import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK2_ENCOUNTER_MAP } from './encountersBook2';
import { SUNBOUGH_BOOK2_MAPS } from './maps';

/**
 * Book 2, Chapter 2A: Service to Kafira — Civic Commissions (Levels 5 -> 6).
 * Session 5 of Canopy of a Thousand Voices.
 *
 * Covers all six straightforward Chapter 2 civic tasks across Kafira's
 * concentric ring-canals:
 *  1. Suspicious Alchemy (5-stage Bazaar-to-Gardens Chase + Witness Smuggle)
 *  2. Flooded Workshop (Shore Up Structure + Community Repair Ritual)
 *  3. Busker Woes (Day-3 Timer & Rethor's Lizardfolk Gang Shack)
 *  4. Tell a Tale (Full 5-Round Tall Tails Folklorist Contest vs 4 Rivals)
 *  5. Ghost Stories (Poltergeist Peaceful Parley + Merchant Kaelen Confrontation)
 *  6. Oozing into Trouble (Carnivorous Gardens Flytraps & Verdurous Ooze)
 */
export const SUNBOUGH_SESSION_5_KAFIRA_SERVICE: SessionModule = {
  id: 'sunbough-s5-kafira-service',
  schemaVersion: 2,
  sessionNumber: 5,
  title: 'Service to Kafira: Civic Commissions',
  subtitle: 'Book 2, Chapter 2A · Ring-Canal Watch, Bazaar Chase & Tall Tails',
  golarionRegion: 'Kafira Concentric Ring-Canals & Market Harbor',
  levelRange: { min: 5, max: 6 },
  advancementXp: 1000,
  downtimeDays: 14,
  ventureCaptain: 'Bell-Captain Ayo & High Chronicler Sefu',
  summary:
    'Step out across Kafira’s ring-canals as newly minted Conversants working alongside the Kafira Chime-Ringers: pursue an alchemical fence in a five-stage market chase, lead a neighborhood Community Repair ritual, raid Rethor’s busker-robbing gang shack before the Marsh Queen silences him, compete in the five-round Tall Tails storytelling contest, quiet a haunted jeweler’s catfolk poltergeist peacefully, and purge mutated oozes from the Carnivorous Gardens.',
  continuityNotes:
    'Builds directly on Session 4’s Conversant promotion and the Marsh Queen / caustic-acid clues. Establishes Chime-Ringer civic reputation, plants the stolen bismuth leopard hook for Thieves’ Swamp, and traces dumped formic-acid runoff across Kafira’s canals into Session 6.',
  foreshadowingSeeds: [
    {
      id: 'seed-b2-bismuth-leopard',
      title: 'The Stolen Bismuth Leopard Figurine',
      hintText:
        'Fallen merchant Kaelen confessed he fenced Jeweler Toku’s prized bismuth leopard figurine to Lady Frog-Foot ("The Marsh Queen")—putting Cinder-Whisker’s spirit permanently to rest requires recovering it from Thieves’ Swamp.',
      originSession: 5,
      status: 'seeded',
      triggerFlag: 's5_kaelen_confessed',
    },
    {
      id: 'seed-b2-acid-dumping',
      title: 'Acid Runoff Along the Outer Ring Canal',
      hintText:
        'The same caustic insect-acid that dissolved Master Potter Amadi’s levee wall also mutated the Carnivorous Gardens oozes—proving serpentfolk agents are running an active alchemical operation somewhere on the canal rim.',
      originSession: 5,
      status: 'seeded',
      triggerFlag: 's5_gardens_cleared',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s5-tiko-choice',
      question:
        'You chased nervous fence Tiko across half of Kafira and learned he was terrified of the Marsh Queen’s reprisals. Looking back, do you feel your cohort struck the right balance between civic justice and mercy?',
      requiresFlag: 's5_alchemy_complete',
      priority: 14,
      dmNote: 'Reflects whether the party smuggled Tiko safely out of Kafira or turned him over to the watch.',
    },
    {
      id: 'refl-s5-tall-tails',
      question:
        'At Tall Tails Riverside House, Kafira’s toughest crowd judged your cohort not by spell slots or blades, but by the stories you carried. Which tale—and which rival storyteller—stuck with you most?',
      requiresFlag: 's5_tall_tails_complete',
      priority: 12,
      dmNote: 'Celebrates the 5-round Folklorist storytelling contest.',
    },
    {
      id: 'refl-s5-cinder-whisker',
      question:
        'Instead of banishing Cinder-Whisker by force, your cohort listened to a grieving catfolk spirit’s story and uncovered Merchant Kaelen’s guilt. How has hearing the hidden side of Kafira changed your view of the city?',
      requiresFlag: 's5_cinder_whisker_calmed',
      priority: 10,
      dmNote: 'Pays off the peaceful poltergeist resolution.',
    },
    {
      id: 'refl-s5-civic-pattern',
      question:
        'Every "unrelated" neighborhood trouble across Kafira—acid-eaten levees, missing reagents, robbed buskers, mutated gardens—points back toward Lady Frog-Foot and her mysterious high-ranking patron. What do you suspect is coming next?',
      priority: 6,
      dmNote: 'Transitions directly into Session 6’s escalating civic trials.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's5-ghost-parley',
      defaultTargetId: 's5-poltergeist-combat',
      targetNodeId: 's5-kaelen-guards-combat',
      requiresFlag: 's5_cinder_whisker_calmed',
      label: 'Hear Cinder-Whisker’s Story & Vow to Recover the Bismuth Leopard (Peaceful Bypass)',
      xpReward: 60,
    },
  ],
  startNodeId: 's5-chime-ringer-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-23T00:00:00.000Z',
  nodes: {
    // ── OPENING BRIEFING WITH BELL-CAPTAIN AYO ───────────────────────────────

    's5-chime-ringer-briefing': {
      id: 's5-chime-ringer-briefing',
      type: 'conversation',
      title: 'Bronze Chimes of the Ring-Canals',
      location: 'Kafira · Inner Ring Bridge & Chime-Ringer Post',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      npcId: 'captain-ayo',
      restAvailability: 'full',
      restReason: 'Fresh morning at Level 5 as newly inducted Conversants entering Kafira.',
      introNarration:
        'Morning sunlight sparkles across Kafira’s concentric turquoise ring-canals as flat-bottomed spice barges pole beneath arched sandstone bridges. Waiting at the bronze-bell watch kiosk beside High Chronicler Sefu is **Bell-Captain Ayo** of the **Kafira Chime-Ringers**—the city’s beloved volunteer peacekeepers who ring braided brass chimes to summon neighbors rather than rule by intimidation.\n\n"So these are the Conversants who brought Mada’s tigers and basilisk home without a scratch!" Bell-Captain Ayo laughs warmly, pinning a small woven bronze watch-chime onto each of your sashes. "Welcome to civic service, scholars. Our boards are overflowing this month—six neighborhood troubles across the rings—and I have a nagging hunch more than one of them leads straight back to your Marsh Queen and those serpent-seal letters."',
      startTurnId: 'turn-ayo-welcome',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-kafira-hub',
      turns: {
        'turn-ayo-welcome': {
          id: 'turn-ayo-welcome',
          speakerName: 'Bell-Captain Ayo',
          speakerRole: 'Watch Coordinator · Kafira Chime-Ringers',
          text: '"Before you pick your first canal boat, remember Kafira’s golden rule: we don’t treat our own neighborhoods like battlefields. Talk first when you can, mend what breaks, and bring troublemakers in breathing unless they leave you no choice. Questions before I pin up the six commissions?"',
          options: [
            {
              id: 'opt-ayo-chime-code',
              label: 'Ask how the Kafira Chime-Ringers coordinate alarms and civic backing across the canal rings.',
              tone: 'Respectful',
              skill: 'society',
              dc: 19,
              stayOnTurn: true,
              setsFlag: 's5_chime_code_known',
              outcomes: {
                success:
                  'Ayo beams and teaches you the three civic chime cadences: two quick rings for a street chase, three steady rings for a canal-wall breach, and a long low chime for neighborhood aid. "Sound those chimes anywhere in Kafira and good neighbors will open doors or clear lanes for you!"',
                failure:
                  'Ayo chuckles and hands you a pocket card sketching the basic chime signals. "Keep it handy—you’ll need it!"',
              },
            },
            {
              id: 'opt-ayo-marsh-queen',
              label: 'Ask what the Chime-Ringers already know about Lady Frog-Foot ("The Marsh Queen").',
              tone: 'Investigative',
              stayOnTurn: true,
              setsFlag: 's5_ayo_swamp_intel',
              outcomes: {
                success:
                  'Ayo’s jovial gaze sharpens. "She used to be a small-time smuggler out past the sewer marsh—then three months ago somebody started bankrolling her with municipal coin and exotic reagents. Work these six commissions carefully and I bet we’ll trace her money all the way to her door."',
              },
            },
            {
              id: 'opt-ayo-asani',
              label: 'Ask how Magistrate-Mayor Asani and Kafira’s Civic Council feel about Sunbough Conversants walking the beats.',
              tone: 'Diplomatic',
              stayOnTurn: true,
              setsFlag: 's5_ayo_asani_note',
              outcomes: {
                success:
                  'Ayo frowns faintly, rubbing his chin. "Honestly? Mayor Asani used to drop by the watch-house twice a week with spiced coffee—lately he’s been shut up inside his estate, sending stiff sealed notes instead. Odd, come to think of it."',
              },
            },
            {
              id: 'opt-ayo-sense',
              label: '[Sense Motive] Gauge Ayo’s posture behind the calm grin—are the Chime-Ringers stretched thinner than he’s letting on?',
              topicTag: 'Sense Motive',
              dc: 19,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's5_ayo_strain_spotted',
              outcomes: {
                criticalSuccess:
                  'Spot on! Half the shift pins on Ayo’s watch-board are pulled off the outer rings to chase false alarms—someone is deliberately keeping Kafira’s wardens scattered while larger plots move under cover!',
                success:
                  'Ayo’s cuffs are damp from running three canal calls himself since dawn; your cohort’s help is urgently needed.',
                failure:
                  'Bell-Captain Ayo keeps an easy, practiced watch-commander’s composure.',
              },
            },
            {
              id: 'opt-ayo-board',
              label: 'Step over to the Kafira Civic Commission Board and map out your first route.',
              nextTurnId: 'turn-ayo-dispatch',
              outcomes: {
                success:
                  'Bell-Captain Ayo unfurls the concentric ring-canal chart of Kafira across the watch table, pinning six colored ribbons onto the bustling wards.',
              },
            },
          ],
        },

        'turn-ayo-dispatch': {
          id: 'turn-ayo-dispatch',
          speakerName: 'Bell-Captain Ayo',
          speakerRole: 'Watch Coordinator · Kafira Chime-Ringers',
          text: '"Six commissions await across the city: **Quartermaster Skrit’s** missing alchemy flasks, **Master Potter Amadi’s** dissolved canal wall, **robbed street buskers** before Rethor’s crew gets silenced, the **Tall Tails storytelling contest**, a **haunted jeweler’s shop**, and **oozes erupting inside the Carnivorous Gardens**. Tackle them in any order—Kafira is counting on you!"',
          options: [
            {
              id: 'opt-ayo-priority',
              label: '[Ask] "Which of these six troubles carries the sharpest deadline if we don’t reach it soon?"',
              tone: 'Tactical',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Ayo taps two ribbons immediately: "Master Amadi’s levee faces the noon surge, and street rumors say the Marsh Queen wants Rethor’s crew silenced before third sunset. Start where your feet carry you fastest!"',
              },
            },
            {
              id: 'opt-ayo-gear',
              label: '[Ask] "Can we sign out spare Chime-Ringer whistles and chalk so neighbors recognize our charter immediately?"',
              tone: 'Practical',
              stayOnTurn: true,
              setsFlag: 's5_chime_whistles_issued',
              outcomes: {
                success:
                  'Ayo grins and slides four gleaming brass pocket-chimes across the oak desk. "Wear them visibly—every ferryman and baker on the rings respects that chime!"',
              },
            },
            {
              id: 'opt-ayo-begin',
              label: 'Ring your bronze watch-chime once and step out into Kafira!',
              concludesConversation: true,
              setsFlag: 's5_chime_ringer_deputized',
              outcomes: {
                success:
                  'A bright, clear note rings over the turquoise canal as your cohort begins its civic tour of Kafira!',
              },
            },
          ],
        },
      },
    },

    // ── INTERACTIVE KAFIRA RING-CANAL HUB ────────────────────────────────────

    's5-kafira-hub': {
      id: 's5-kafira-hub',
      type: 'hub',
      title: 'Kafira Ring-Canal Civic Board',
      location: 'Kafira · Concentric Canal Wards',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'full',
      restReason: 'Return across the bridge to Spire Dormitory or rest at a Chime-Ringer hospice between commissions.',
      narration:
        'From the central white dome of the Sunbough Collegium, Kafira’s three turquoise canal rings fan outward like ripples in a sunlit pond—bridges humming with spice sellers, buskers, ceramicists, and crimson-tiled workshops. Select any of the six active civic commissions on the map below; completing all six prepares your cohort for the escalating trials of Kafira and Level 6!',
      maxTimeSegments: 6,
      minTimeSegmentsRequired: 6,
      segmentMinutes: 180,
      climaxNodeId: 's5-debrief',
      climaxLabel: 'Deliver Full Civic Report to Bell-Captain Ayo & Sefu',
      leads: [
        {
          id: 'lead-s5-alchemy',
          title: 'Commission 1 · Suspicious Alchemy (5-Stage Bazaar-to-Gardens Chase)',
          location: 'Kafira Trading Bazaar → Carnivorous Gardens',
          category: 'Investigation',
          description:
            'Trace Quartermaster Skrit’s missing acid-proof flasks to bazaar merchant Boz, chase nervous fence Tiko across five Kafira landmarks, and decide his fate.',
          targetNodeId: 's5-alchemy-lead',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-potter',
          title: 'Commission 2 · Flooded Workshop (Shore Up & Community Repair)',
          location: 'Potter’s Quarter · Master Amadi’s Kiln',
          category: 'Investigation',
          description:
            'Help Master Potter Amadi brace his acid-dissolved canal wall and rally neighbors for a joyous Community Repair ritual.',
          targetNodeId: 's5-potter-workshop',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-buskers',
          title: 'Commission 3 · Busker Woes (Raid Rethor’s Gang Shack)',
          location: 'Outer Canal · Rethor’s Shack',
          category: 'Optional Combat',
          description:
            'Follow Chime-Ringer and performer leads to Rethor’s canal-edge hideout and recover stolen instruments before the Marsh Queen’s Day-3 purge.',
          targetNodeId: 's5-busker-clue',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-tall-tails',
          title: 'Commission 4 · Tell a Tale (5-Round Tall Tails Contest)',
          location: 'Golden Crane Pavilion · Tall Tails Stage',
          category: 'Conversation',
          description:
            'Take the riverside stage at Tall Tails and outshine four beloved Kafira storytellers across five Folklorist rounds.',
          targetNodeId: 's5-tall-tails-contest',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-ghost',
          title: 'Commission 5 · Ghost Stories (Haunted Jeweler & Bismuth Leopard)',
          location: 'West Ring · Jeweler Toku & Merchant Kaelen',
          category: 'Conversation',
          description:
            'Answer Master Vira’s call to aid Jeweler Toku, parley peacefully with catfolk poltergeist Cinder-Whisker, and confront fallen Merchant Kaelen.',
          targetNodeId: 's5-ghost-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-gardens',
          title: 'Commission 6 · Oozing into Trouble (Carnivorous Gardens)',
          location: 'Inner North Ring · The Carnivorous Gardens',
          category: 'Optional Combat',
          description:
            'Join eccentric Lecturer Zaro and Botanist Sela to rescue the Carnivorous Gardens from acid-mutated oozes erupting out of dying flytraps.',
          targetNodeId: 's5-gardens-intro',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
        aspectRatio: '18 / 24',
        startXPct: 50,
        startYPct: 44,
        ambientHint: 'Six neighborhood commissions await across Kafira’s ring-canals—check in with Halima at the harbor market anytime.',
        markers: [
          {
            id: 'mk-s5-halima',
            label: 'Visit Scribe-Merchant Halima',
            subtitle: 'Book 1 Ally · Harbor Bazaar Tips',
            kind: 'conversation',
            xPct: 48,
            yPct: 76,
            npcName: 'Scribe-Merchant Halima',
            npcRole: 'Canal Bazaar Merchant · Book 1 Ally',
            inlineDialogue: {
              greeting:
                'Scribe-Merchant Halima waves enthusiastically from beneath her saffron awning beside the harbor market! "Look at those gleaming Conversant sashes! My favorite first-years all grown up—tell me, are you chasing that jumpy fence Tiko, or gearing up to take down Grandmother Oka at Tall Tails tonight?"',
              options: [
                {
                  id: 'inl-halima-chase-tip',
                  label: 'Ask Halima for shortcuts through the Spice Market and Laundry Alley.',
                  stayOnTurn: true,
                  setsFlag: 's5_halima_shortcut',
                  outcomes: {
                    success:
                      'Halima leans across her ink jars with a conspiratorial wink. "Cut behind the indigo dye-vats in Laundry Alley and flash your bronze chime to ferryman Kofi on Ring Two—he’ll shave two whole minutes off any foot-chase!"',
                  },
                },
                {
                  id: 'inl-halima-tales-tip',
                  label: 'Ask Halima what the Tall Tails regulars love most in a winning story.',
                  stayOnTurn: true,
                  setsFlag: 's5_halima_story_tip',
                  outcomes: {
                    success:
                      '"Never preach at them!" Halima laughs. "Give them a bright opening hook, let the audience clap the chorus, and end with a clever twist where humility outsmarts greed—that wins the Golden Crane every time!"',
                  },
                },
                {
                  id: 'inl-halima-asani-gossip',
                  label: '[Society] Ask Halima why Magistrate-Mayor Asani has been seen so rarely along the canal docks lately.',
                  skill: 'society',
                  dc: 19,
                  stayOnTurn: true,
                  setsFlag: 's5_halima_mayor_rumor',
                  outcomes: {
                    success:
                      'Halima lowers her voice behind a stack of spice ledgers: "Oddest thing—Asani used to walk the Bazaar every Fireday sampling ginger tea! Lately his retainers turn away every caller saying ‘plumbers are fixing his reflecting pool’—for three weeks straight!"',
                    failure:
                      'Halima shrugs: "Busy monsoon budget season, I suppose—though the whole eastern ward misses seeing him smile at the stalls."',
                  },
                },
                {
                  id: 'inl-halima-toku-ghost',
                  label: 'Ask Halima if she knows the real history behind Jeweler Toku’s haunted west-ring shop.',
                  stayOnTurn: true,
                  setsFlag: 's5_halima_ghost_rumor',
                  outcomes: {
                    success:
                      'Halima sighs softly: "Years ago, a brave catfolk courier named Cinder-Whisker died defending Toku’s workshop from thieves—and Toku poured his whole grief into carving that iridescent bismuth leopard. If the shop is haunted, listen with your heart before waving incense!"',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s5-peers',
            label: 'Catch Up with Zahir & Kess at the Canal Tea-Stall',
            subtitle: 'Spire Dormitory Classmates · Street Rumors',
            kind: 'conversation',
            xPct: 40,
            yPct: 54,
            npcName: 'Zahir Slypaw & Kess',
            npcRole: 'Spire Dormitory Classmates · Book 1 Companions',
            inlineDialogue: {
              greeting:
                'Zahir Slypaw waves a steaming sesame skewer from a canal-side tea bench while Kess spreads damp hand-drawn culvert maps across the table! "Hey, Conversants!!" Zahir grins. "Before you ask—no, I did NOT sample the Carnivorous Gardens’ pickled figs! We’ve been tracking neighborhood whispers all morning to help your six commissions!"',
              options: [
                {
                  id: 'inl-s5-peers-rethor',
                  label: 'Ask Zahir what the street musicians whispered about Rethor’s extortion gang.',
                  stayOnTurn: true,
                  setsFlag: 's5_peers_rethor_tip',
                  outcomes: {
                    success:
                      'Zahir taps his nose proudly: "Rethor’s lookout whistles whenever gold robes cross the north footbridge—approach along the dry reed-dock behind his shack and you’ll catch them counting stolen flutes before they can bolt!"',
                  },
                },
                {
                  id: 'inl-s5-peers-culverts',
                  label: '[Crafting] Compare Kess’s canal-sluice sketches against Potter Amadi’s levee and the Carnivorous Gardens.',
                  skill: 'crafting',
                  dc: 18,
                  stayOnTurn: true,
                  setsFlag: 's5_peers_culvert_tip',
                  outcomes: {
                    success:
                      'Kess beams excitedly: "Look at the current arrows! Both Amadi’s dissolved wall AND the Gardens’ sick flytraps sit directly downstream of the eastern residential sluices—somebody dumped industrial acid right into Ring Two!"',
                    failure:
                      'Kess laughs sheepishly at her ink-smudged diagram: "Okay, I dropped mango chutney over Ring Three, but the water definitely flows east to west!"',
                  },
                },
                {
                  id: 'inl-s5-peers-morale',
                  label: 'Split a plate of Zahir’s warm honey-sesame skewers and trade Spire Dormitory news.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Shared laughter over spiced tea lifts everyone’s spirits—reminding your cohort why Kafira and Sunbough feel like home.',
                  },
                },
                {
                  id: 'inl-s5-peers-tall-tails',
                  label: 'Ask Kess and Zahir to cheer from the front row when you step onto the Tall Tails stage.',
                  stayOnTurn: true,
                  setsFlag: 's5_peers_cheering_squad',
                  outcomes: {
                    success:
                      'Zahir snaps a crisp salute: "Count on us—we’ll bring Dario, Amara, and enough applause to rattle the Golden Crane’s rafters!"',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s5-alchemy',
            label: '1. Suspicious Alchemy (Bazaar Chase)',
            subtitle: 'Quartermaster Skrit & 5-Stage Chase',
            kind: 'hub_lead',
            xPct: 52,
            yPct: 68,
            hubLeadId: 'lead-s5-alchemy',
            targetNodeId: 's5-alchemy-lead',
          },
          {
            id: 'mk-s5-potter',
            label: '2. Flooded Workshop (Community Repair)',
            subtitle: 'Master Potter Amadi’s Dissolved Levee',
            kind: 'hub_lead',
            xPct: 66,
            yPct: 24,
            hubLeadId: 'lead-s5-potter',
            targetNodeId: 's5-potter-workshop',
          },
          {
            id: 'mk-s5-buskers',
            label: '3. Busker Woes (Rethor’s Shack)',
            subtitle: 'Stop the Extortion Crew Before Day 3',
            kind: 'hub_lead',
            xPct: 58,
            yPct: 16,
            hubLeadId: 'lead-s5-buskers',
            targetNodeId: 's5-busker-clue',
          },
          {
            id: 'mk-s5-tall-tails',
            label: '4. Tell a Tale (Tall Tails Contest)',
            subtitle: '5-Round Folklorist Storytelling Duel',
            kind: 'hub_lead',
            xPct: 38,
            yPct: 72,
            hubLeadId: 'lead-s5-tall-tails',
            targetNodeId: 's5-tall-tails-contest',
          },
          {
            id: 'mk-s5-ghost',
            label: '5. Ghost Stories (Jeweler Toku)',
            subtitle: 'Poltergeist Parley & Bismuth Leopard',
            kind: 'hub_lead',
            xPct: 26,
            yPct: 48,
            hubLeadId: 'lead-s5-ghost',
            targetNodeId: 's5-ghost-parley',
          },
          {
            id: 'mk-s5-gardens',
            label: '6. Oozing into Trouble (Gardens)',
            subtitle: 'Carnivorous Gardens Flytraps & Oozes',
            kind: 'hub_lead',
            xPct: 34,
            yPct: 26,
            hubLeadId: 'lead-s5-gardens',
            targetNodeId: 's5-gardens-intro',
          },
          {
            id: 'mk-s5-finish',
            label: 'Report All Six Commissions to Ayo & Sefu',
            subtitle: 'Unlocks After All 6 Tasks Complete',
            kind: 'climax',
            xPct: 50,
            yPct: 40,
            targetNodeId: 's5-debrief',
          },
        ],
      },
    },

    // ── COMMISSION 1: SUSPICIOUS ALCHEMY & 5-STAGE BAZAAR CHASE ──────────────

    's5-alchemy-lead': {
      id: 's5-alchemy-lead',
      type: 'conversation',
      title: 'Quartermaster Skrit & The Loud Bazaar Merchant',
      location: 'Kafira · South Market Harbor Bazaar',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'short_only',
      introNarration:
        'At the Sunbough supply jetty, anxious kobold **Quartermaster Skrit** waves a chewed inventory ledger: twelve thick-walled borosilicate acid carboys vanished from campus stores and turned up at the stall of **Merchant Boz**, Kafira’s booming, brass-lunged glass dealer. When you reach Boz’s sun-baked market booth, Boz cheerfully points a meaty thumb across the plaza: "Sure I bought ’em—from that twitchy fellow in the green cap right over there! HEY, TIKO! THESE SCHOLARS WANNA TALK TO YOU!"\n\nAt Boz’s bellow, the green-capped fence **Tiko** drops a crate of empty vials, goes white as chalk, and sprints straight into the bustling Spice Market!',
      startTurnId: 'turn-boz-alert',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-bazaar-chase',
      turns: {
        'turn-boz-alert': {
          id: 'turn-boz-alert',
          speakerName: 'Merchant Boz',
          speakerRole: 'Enthusiastically Loud Glass Dealer',
          text: '"Whoops! Guess he’s in a hurry! Go get him, Conversants—and don’t break my saffron jars on your way out!"',
          options: [
            {
              id: 'opt-boz-crate-clue',
              label: '[Perception] Glance swiftly into the dropped glassware crate—spot any labels or residues before giving chase!',
              tone: 'Observant',
              checkAction: 'seek',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's5_tiko_crate_clue',
              outcomes: {
                success:
                  'Tucked inside the straw is a damp reed-twine tag stamped with a webbed-foot wax mark and a scrawled pier number behind the inner estates!',
                failure:
                  'Only rattled borosilicate necks clink inside the crate as Tiko disappears between saffron awnings.',
              },
            },
            {
              id: 'opt-boz-ask-direction',
              label: '[Diplomacy] Shout back to Merchant Boz: "Did Tiko say where he was hauling the rest of those flasks?"',
              tone: 'Quick',
              skill: 'diplomacy',
              dc: 18,
              stayOnTurn: true,
              outcomes: {
                success:
                  'Boz cups his hands and bellows: "Said he had a cousin’s barge moored near the Carnivorous Gardens wall—he’ll bolt straight northwest!"',
                failure:
                  'Boz shrugs apologetically over the market din: "Only muttered about getting clear of the canals before dusk!"',
              },
            },
            {
              id: 'opt-chase-call-out',
              label: '[Diplomacy] Shout across the plaza: "Tiko—we’re Sunbough, not Frog-Foot! Stop and we’ll protect you!"',
              tone: 'Empathetic',
              nextTurnId: 'turn-chase-launch',
              outcomes: {
                success:
                  'Tiko actually hesitates half a stride, torn between terror and hope, before panic wins out and he bolts into the Spice Market!',
              },
            },
            {
              id: 'opt-chase-start-sprint',
              label: 'Blow two sharp notes on your Chime-Ringer whistle and sprint after Tiko into the Spice Market!',
              tone: 'Athletic',
              nextTurnId: 'turn-chase-launch',
              outcomes: {
                success:
                  'Market shoppers part cleanly at your Chime-Ringer cadence as Tiko vaults a cardamom cart ahead!',
              },
            },
          ],
        },
        'turn-chase-launch': {
          id: 'turn-chase-launch',
          speakerName: 'Tiko (Fleeing Fence)',
          speakerRole: 'Five-Stage Chase Across Kafira',
          text: 'Tiko glances over his shoulder in sheer terror—"No! If the Marsh Queen finds out I talked, I’m crocodile bait!"—and dives headfirst into the crowded bazaar lanes!',
          options: [
            {
              id: 'opt-chase-flank-route',
              label: 'Split into a fast pincer along the awning roofs and cobblestones to herd him toward the Carnivorous Gardens!',
              tone: 'Tactical',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort fans out smoothly across five landmarks of Kafira: Spice Market → Laundry Alley → Canal Ferry → Watch-Gate → Carnivorous Gardens!',
              },
            },
            {
              id: 'opt-chase-signal-chimes',
              label: 'Sound the two-beat Chime-Ringer chase cadence so canal ferrymen and watch-posts stay alert ahead!',
              tone: 'Civic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Answering chimes echo across the ring-canals as the Five-Stage Bazaar-to-Gardens Chase begins!',
              },
            },
            {
              id: 'opt-chase-begin-stages',
              label: 'Sprint headlong into the Spice Market right on Tiko’s heels!',
              concludesConversation: true,
              outcomes: {
                success:
                  'The chase is on across five landmarks of Kafira: Spice Market → Laundry Alley → Canal Ferry → Watch-Gate → Carnivorous Gardens!',
              },
            },
          ],
        },
      },
    },

    's5-bazaar-chase': {
      id: 's5-bazaar-chase',
      type: 'conversation',
      title: 'Five-Stage Chase: From Spice Market to the Gardens',
      location: 'Kafira · Bazaar, Alleys, Canal & Gate',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
      restAvailability: 'none',
      introNarration:
        'Tiko knows every shortcut in the lower market—overtake him across five fast-moving Kafira obstacles before he slips into the outer marshes!',
      startTurnId: 'chase-stage-1',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-tiko-interrogation',
      turns: {
        'chase-stage-1': {
          id: 'chase-stage-1',
          speakerName: 'Chase Stage 1 of 5 · Crowded Spice Market',
          speakerRole: 'Chase Obstacle · DC 19–20',
          text: 'Tiko kicks over a pyramid of brass spice bowls, throwing up a blinding orange cloud of turmeric and pepper while shoppers scramble across the cobbles!',
          options: [
            {
              id: 'opt-c1-acrobatics',
              label: 'Vault cleanly atop the wooden stall awnings above the pepper cloud.',
              skill: 'acrobatics',
              dc: 19,
              setsFlag: 's5_chase_pt_1',
              nextTurnId: 'chase-stage-2',
              outcomes: {
                criticalSuccess:
                  'You bound effortlessly from awning to awning, closing half the gap before Tiko even reaches the alley mouth! (+2 Chase Points)',
                success:
                  'You leap neatly over the spilled bowls without losing a single stride! (+1 Chase Point)',
                failure:
                  'A sneeze slows you for half a beat, though you keep Tiko’s green cap in sight as he darts into Laundry Alley.',
              },
            },
            {
              id: 'opt-c1-diplomacy',
              label: 'Sound your bronze Chime-Ringer cadence so spice vendors part an instant lane!',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's5_chase_pt_1',
              nextTurnId: 'chase-stage-2',
              outcomes: {
                success:
                  'Vendors cheer and pull their handcarts aside—handing you a wide open sprint straight into Laundry Alley! (+1 Chase Point)',
                failure:
                  'The crowd takes a moment to clear, letting Tiko turn the corner just ahead.',
              },
            },
            {
              id: 'opt-c1-perception',
              label: 'Spot the narrow spice-porter service lane skirting clean around the pepper cloud!',
              checkAction: 'seek',
              dc: 19,
              setsFlag: 's5_chase_pt_1',
              nextTurnId: 'chase-stage-2',
              outcomes: {
                success:
                  'You slip cleanly down the uncluttered porters’ passage and pop out right on Tiko’s heel! (+1 Chase Point)',
                failure:
                  'A stacked clove basket narrows the exit, costing half a beat.',
              },
            },
            {
              id: 'opt-c1-nature',
              label: 'Sweep a crisp Monsoon-Scribe breeze across the stalls to part the choking turmeric haze!',
              skill: 'nature',
              dc: 19,
              setsFlag: 's5_chase_pt_1',
              nextTurnId: 'chase-stage-2',
              outcomes: {
                success:
                  'Merchants cheer as the orange cloud clears cleanly upward, leaving an unobstructed sprint! (+1 Chase Point)',
                failure:
                  'The breeze swirls sideways before clearing, though you keep Tiko’s green cap in view.',
              },
            },
          ],
        },

        'chase-stage-2': {
          id: 'chase-stage-2',
          speakerName: 'Chase Stage 2 of 5 · Narrow Laundry Alley',
          speakerRole: 'Chase Obstacle · DC 19–20',
          text: 'Sheets dyed indigo and marigold whip across a narrow canyon of balconies! Tiko yanks a clothesline loose, dropping wet silk curtains directly across your path!',
          options: [
            {
              id: 'opt-c2-halima',
              label: '[Halima’s Shortcut] Cut behind the indigo dye-vats as Scribe-Merchant Halima tipped you off!',
              requiresFlag: 's5_halima_shortcut',
              skill: 'society',
              dc: 16,
              setsFlag: 's5_chase_pt_2',
              nextTurnId: 'chase-stage-3',
              outcomes: {
                success:
                  'Halima’s side passage drops you out ahead of the falling laundry—you burst onto the canal quay right behind Tiko’s heels! (+2 Chase Points)',
                failure:
                  'A wet dyeworker’s cart clips your shoulder, though you still emerge onto the canal quay in pursuit.',
              },
            },
            {
              id: 'opt-c2-athletics',
              label: 'Slide smoothly underneath the tangled silk lines and kick off the alleyway stone.',
              skill: 'athletics',
              dc: 20,
              setsFlag: 's5_chase_pt_2',
              nextTurnId: 'chase-stage-3',
              outcomes: {
                success:
                  'Clean slide! You pop straight back to your feet as Tiko sprints toward the Ring-Two canal ferry! (+1 Chase Point)',
                failure:
                  'Tangled indigo linen wraps your boots for two precious seconds before you yank free.',
              },
            },
            {
              id: 'opt-c2-acrobatics',
              label: 'Kick off a dye-cask onto the second-story balcony rail and sprint above the falling curtains!',
              skill: 'acrobatics',
              dc: 19,
              setsFlag: 's5_chase_pt_2',
              nextTurnId: 'chase-stage-3',
              outcomes: {
                success:
                  'Laughing laundresses clap as you bound cleanly across the sunlit timber rails onto the canal quay! (+1 Chase Point)',
                failure:
                  'A slick wet rail forces an unplanned hop back down to the cobbles.',
              },
            },
            {
              id: 'opt-c2-crafting',
              label: 'Yank the brass counter-weight pulley bolted beside the alley wall to whip the lines right back up!',
              skill: 'crafting',
              dc: 19,
              setsFlag: 's5_chase_pt_2',
              nextTurnId: 'chase-stage-3',
              outcomes: {
                success:
                  'Snap! The weighted pulley lifts the whole silk canopy clear above your heads without smudging a single yard of cloth! (+1 Chase Point)',
                failure:
                  'The rusted ratchet groans halfway up, leaving just enough gap to duck through.',
              },
            },
          ],
        },

        'chase-stage-3': {
          id: 'chase-stage-3',
          speakerName: 'Chase Stage 3 of 5 · Ring-Canal Ferry Crossing',
          speakerRole: 'Chase Obstacle · DC 20',
          text: 'Tiko leaps onto a departing melon barge mid-channel and shoves the mooring pole free—leaving fifteen feet of churning turquoise canal water between you and the far bank!',
          options: [
            {
              id: 'opt-c3-leap',
              label: 'Bound across the floating supply skiffs in a rhythmic running jump!',
              skill: 'athletics',
              dc: 20,
              setsFlag: 's5_chase_pt_3',
              nextTurnId: 'chase-stage-4',
              outcomes: {
                success:
                  'Every skiff dips barely an inch as you clear the canal dry-shod, startling Tiko mid-stride! (+1 Chase Point)',
                failure:
                  'Splash! You haul yourself dripping up the far stone embankment—wet, determined, and still closing in.',
              },
            },
            {
              id: 'opt-c3-arcana',
              label: 'Channel a brief gust or water-stepping flourish to skim straight across the wake.',
              skill: 'arcana',
              dc: 20,
              setsFlag: 's5_chase_pt_3',
              nextTurnId: 'chase-stage-4',
              outcomes: {
                success:
                  'Barge passengers gasp in delight as Sunbough magic carries your cohort effortlessly over the canal! (+1 Chase Point)',
                failure:
                  'The surge catches your hem halfway across, forcing a hurried scramble up the far ladder.',
              },
            },
            {
              id: 'opt-c3-ferryman',
              label: 'Flash your bronze watch-chime at ferryman Kofi to swing his swift river-punt straight beneath your boots!',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's5_chase_pt_3',
              nextTurnId: 'chase-stage-4',
              outcomes: {
                success:
                  'Kofi grins widely and poles his punt sideways like a living bridge—vaulting you onto the far steps without a wet ankle! (+1 Chase Point)',
                failure:
                  'Kofi’s punt bumps the stone quay a half-pace late, though he still ferries you safely over.',
              },
            },
            {
              id: 'opt-c3-crane',
              label: 'Catch the swinging wooden melon-crane rope and arc gracefully over the turquoise channel!',
              skill: 'acrobatics',
              dc: 19,
              setsFlag: 's5_chase_pt_3',
              nextTurnId: 'chase-stage-4',
              outcomes: {
                success:
                  'Like river-acrobats at the Monsoon Festival, you land squarely on the far landing right behind Tiko! (+1 Chase Point)',
                failure:
                  'The crane dips low enough to soak your boots before you tumble onto the far stones.',
              },
            },
          ],
        },

        'chase-stage-4': {
          id: 'chase-stage-4',
          speakerName: 'Chase Stage 4 of 5 · Chime-Ringer Watch-Gate',
          speakerRole: 'Chase Obstacle · DC 19–20',
          text: 'An ox-drawn lumber wagon jams the stone archway of the Outer Ring Watch-Gate! Tiko ducks cleanly beneath the wagon’s axles while flustered porters wave their arms.',
          options: [
            {
              id: 'opt-c4-nature',
              label: 'Calm the startled oxen with a soothing whistle so they step neatly aside.',
              skill: 'nature',
              dc: 19,
              setsFlag: 's5_chase_pt_4',
              nextTurnId: 'chase-stage-5',
              outcomes: {
                success:
                  'Both oxen gently pivot three paces right, opening a crystal-clear sprint lane straight toward the Carnivorous Gardens! (+1 Chase Point)',
                failure:
                  'The oxen snort stubbornly, forcing you to clamber over the stacked logs instead.',
              },
            },
            {
              id: 'opt-c4-thievery',
              label: 'Slip through the narrow watch-post side turnstile by flipping its brass catch in stride.',
              skill: 'thievery',
              dc: 19,
              setsFlag: 's5_chase_pt_4',
              nextTurnId: 'chase-stage-5',
              outcomes: {
                success:
                  'Click! You glide through the side arch without breaking pace! (+1 Chase Point)',
                failure:
                  'The brass latch sticks momentarily before popping open with a metallic clang.',
              },
            },
            {
              id: 'opt-c4-athletics',
              label: 'Vault straight over the stacked cedar timber in two clean bounding strides!',
              skill: 'athletics',
              dc: 19,
              setsFlag: 's5_chase_pt_4',
              nextTurnId: 'chase-stage-5',
              outcomes: {
                success:
                  'You clear the whole lumber load without displacing a single plank, dropping right behind Tiko’s heels! (+1 Chase Point)',
                failure:
                  'A rolling cedar log wobbles beneath your heel before you leap clear.',
              },
            },
            {
              id: 'opt-c4-command',
              label: 'Command the gate-porters sharply in Bell-Captain Ayo’s name to heave the wagon tongue clear!',
              skill: 'intimidation',
              dc: 19,
              setsFlag: 's5_chase_pt_4',
              nextTurnId: 'chase-stage-5',
              outcomes: {
                success:
                  'Four porters snap into motion instantly, swinging the heavy yoke aside to open the whole stone archway! (+1 Chase Point)',
                failure:
                  'The startled porters bump elbows before clearing just enough space to squeeze through.',
              },
            },
          ],
        },

        'chase-stage-5': {
          id: 'chase-stage-5',
          speakerName: 'Chase Stage 5 of 5 · Carnivorous Gardens Perimeter',
          speakerRole: 'Final Chase Cornering · DC 19',
          text: 'Out of breath and terrified, Tiko scrambles over the mossy low stone wall of the Carnivorous Gardens—right into a dead-end vine bower where flowering tendrils sway overhead!',
          options: [
            {
              id: 'opt-c5-corner',
              label: '[Survival] Cut off both vine arches simultaneously and gently pull Tiko clear of a snapping pitcher-vine!',
              skill: 'survival',
              dc: 19,
              setsFlag: 's5_chase_caught_clean',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'You catch Tiko by the collar a heartbeat before a giant pitcher-vine snaps shut around his boot! Shaking from head to toe, he slumps onto the mossy bench and raises both hands in surrender.',
                success:
                  'Cornered neatly between the mossy plinths, Tiko drops his satchel and slumps to the cobblestones, gasping for air.',
                failure:
                  'Tiko trips over a creeping vine root himself and skids neatly to your boots—panting, rattled, and ready to talk!',
              },
            },
            {
              id: 'opt-c5-diplomacy',
              label: '[Diplomacy] Lower your hands calmly and promise Tiko safety from the Marsh Queen if he steps away from the vines.',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's5_chase_caught_clean',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Tiko bursts into shaky tears of relief, dropping his satchel and stepping straight out of the snapping vine’s reach into your cohort’s protection!',
                success:
                  'Hearing genuine mercy in your voice, Tiko freezes, drops his cap, and surrenders willingly.',
                failure:
                  'He nearly bolts again before realizing the garden wall behind him is sheer—and slumps down panting.',
              },
            },
            {
              id: 'opt-c5-nature',
              label: '[Nature] Toss a scrap of dried jerky into the nearest pitcher-vine to lull its snap while closing the arch!',
              skill: 'nature',
              dc: 18,
              setsFlag: 's5_chase_caught_clean',
              concludesConversation: true,
              outcomes: {
                success:
                  'The hungry vine curls contentedly around the jerky instead of Tiko’s ankle, leaving the shaken fence awestruck and ready to surrender!',
                failure:
                  'The vine snaps harmlessly past Tiko’s sleeve, scaring him straight into your waiting arms.',
              },
            },
            {
              id: 'opt-c5-athletics',
              label: '[Athletics] Vault the mossy balustrade from above to block the last garden gate in one clean bound!',
              skill: 'athletics',
              dc: 19,
              setsFlag: 's5_chase_caught_clean',
              concludesConversation: true,
              outcomes: {
                success:
                  'Dropping lightly onto the garden gate stones, you cut off every escape route—Tiko throws up his hands immediately!',
                failure:
                  'Your landing sends wet moss flying, startling Tiko into stumbling cleanly onto the gazebo bench.',
              },
            },
          ],
        },
      },
    },

    's5-tiko-interrogation': {
      id: 's5-tiko-interrogation',
      type: 'conversation',
      title: 'Tiko’s Confession & Witness Protection Choice',
      location: 'Carnivorous Gardens · Mossy Gazebo Bench',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
      restAvailability: 'short_only',
      introNarration:
        'Hands trembling, Tiko sits on the curved stone bench inside the Carnivorous Gardens catching his breath. "Please—don’t haul me down the main boulevard in chains! If **Lady Frog-Foot’s** lookouts spot me talking to Sunbough Conversants, I won’t see sunrise!"',
      startTurnId: 'turn-tiko-confess',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-kafira-hub',
      turns: {
        'turn-tiko-confess': {
          id: 'turn-tiko-confess',
          speakerName: 'Tiko',
          speakerRole: 'Terrified Canal Fence',
          text: '"I swear I didn’t know what they were brewing! A frog-kin runner from the Marsh Queen paid me triple silver to swipe thick acid flasks from Quartermaster Skrit’s dock and deliver them to a quiet stone barge moored behind **Magistrate-Mayor Asani’s** canal wall! Wait—don’t look at me like that—I saw the barge lantern myself!"',
          options: [
            {
              id: 'opt-tiko-sense',
              label: '[Sense Motive] Check whether Tiko is spinning a lie about Magistrate-Mayor Asani’s estate.',
              topicTag: 'Sense Motive',
              dc: 20,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's5_tiko_truth_verified',
              outcomes: {
                success:
                  'Pure, unadulterated panic—Tiko isn’t lying by a single syllable. Acid flasks from Sunbough truly went straight to a barge behind Magistrate-Mayor Asani’s manor!',
                failure:
                  'He’s so frantic it’s hard to tell whether he’s certain of the estate or just naming the richest house on that ring.',
              },
            },
            {
              id: 'opt-tiko-ask-runner',
              label: '[Follow-Up · Society] "Describe the frog-kin runner who paid you—any gang signals, whistles, or drop-off times?"',
              tone: 'Investigative',
              skill: 'society',
              dc: 19,
              stayOnTurn: true,
              setsFlag: 's5_tiko_runner_intel',
              outcomes: {
                success:
                  'Tiko shivers: "Wore a violet reed-cord around his wrist and carried a tiny brass crocodile-whistle! Said Lady Frog-Foot only sends boats into Kafira after moonrise."',
                failure:
                  'Tiko shakes his head fast: "Kept his hood pulled low—just smelled like marsh reeds and paid in minted civic silver!"',
              },
            },
            {
              id: 'opt-tiko-ask-lantern',
              label: '[Follow-Up · Arcana] "What color was the barge lantern behind Mayor Asani’s wall, and did the crew sound human?"',
              tone: 'Analytical',
              skill: 'arcana',
              dc: 19,
              stayOnTurn: true,
              setsFlag: 's5_tiko_serpent_clue',
              outcomes: {
                success:
                  'Tiko’s eyes go wide: "Pale emerald glass! And the tall hooded steward who signed my slip spoke with a weird dry hiss—like reeds rubbing in wind!" (Serpentfolk!)',
                failure:
                  'Tiko rubs his temples: "Greenish glass, I think—I didn’t hang around long enough to chat with the steward!"',
              },
            },
            {
              id: 'opt-tiko-press-hard',
              label: '[Intimidation] "Every name, Tiko—holding anything back won’t keep you safe from either Frog-Foot or the Chime-Ringers!"',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 19,
              nextTurnId: 'turn-tiko-fate',
              outcomes: {
                success:
                  'Tiko blurts out the pier number, the moonrise password ("monsoon reed"), and begs on shaking knees for safe passage out of Kafira!',
                failure:
                  'Tiko flinches back against the stone bench, insisting he has already told you everything he saw.',
              },
            },
            {
              id: 'opt-tiko-next',
              label: 'Reassure him calmly and decide how your cohort will protect—or process—Tiko now that he has confessed.',
              nextTurnId: 'turn-tiko-fate',
              outcomes: {
                success:
                  'Tiko clutches his green cap tightly, eyes darting anxiously toward the overgrown garden arches.',
              },
            },
          ],
        },

        'turn-tiko-fate': {
          id: 'turn-tiko-fate',
          speakerName: 'Tiko',
          speakerRole: 'At Your Cohort’s Mercy',
          text: '"I’ve got a cousin who runs river-reed barges three towns downriver. Help me slip out through the west harbor tonight, and I’ll sign a full sworn testimony for Bell-Captain Ayo and leave petty fencing forever!"',
          options: [
            {
              id: 'opt-tiko-smuggle',
              label: '[Mercy Route] Arrange a quiet midnight river-barge passage through Halima and Bell-Captain Ayo to smuggle Tiko safely out of Kafira.',
              tone: 'Compassionate',
              skill: 'stealth',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_alchemy_complete',
              choice: {
                id: 's5_tiko_fate',
                value: 'smuggled_safe',
                summary: 'Took Tiko’s sworn confession and secretly smuggled him out of Kafira away from the Marsh Queen’s killers.',
                traits: ['merciful', 'clever'],
              },
              outcomes: {
                success:
                  'Under dusk lanterns, you guide Tiko safely onto his cousin’s outbound reed barge—securing his full signed testimony and saving his life! (Commission 1 Complete!)',
                failure:
                  'A nervous dash past two marsh lookouts nearly blows the plan, yet Tiko slips safely aboard the barge and waves tearful thanks as the boat glides downstream. (Commission 1 Complete!)',
              },
            },
            {
              id: 'opt-tiko-watch',
              label: '[Lawful Route] Escort Tiko under hooded Chime-Ringer guard directly into Bell-Captain Ayo’s protective custody.',
              tone: 'Principled',
              concludesConversation: true,
              setsFlag: 's5_alchemy_complete',
              choice: {
                id: 's5_tiko_fate',
                value: 'watch_custody',
                summary: 'Placed Tiko under sworn Chime-Ringer protective custody to answer for the stolen Collegium glassware.',
                traits: ['lawful', 'principled'],
              },
              outcomes: {
                success:
                  'Bell-Captain Ayo posts trusted watch-volunteers at the lockup door and logs Tiko’s startling testimony about the barge behind Asani’s manor! (Commission 1 Complete!)',
              },
            },
            {
              id: 'opt-tiko-sanctuary',
              label: '[Collegium Sanctuary · Diplomacy] Shelter Tiko quietly in Sunbough’s guest kitchen under Lore-Keeper Tunde’s eye—letting him repay Quartermaster Skrit through honest work.',
              tone: 'Restorative',
              skill: 'diplomacy',
              dc: 18,
              concludesConversation: true,
              setsFlag: 's5_alchemy_complete',
              choice: {
                id: 's5_tiko_fate',
                value: 'campus_sanctuary',
                summary: 'Granted Tiko quiet sanctuary on Sunbough Island to repay his debt honestly while safely out of the Marsh Queen’s reach.',
                traits: ['restorative', 'empathetic'],
              },
              outcomes: {
                success:
                  'Head Cook Binta immediately puts a tearfully grateful Tiko to work peeling yams well inside Sunbough’s wards, while Quartermaster Skrit logs his full sworn testimony! (Commission 1 Complete!)',
                failure:
                  'Quartermaster Skrit grumbles at first, yet Lore-Keeper Tunde approves the sanctuary plan so Tiko can testify safely without fear. (Commission 1 Complete!)',
              },
            },
            {
              id: 'opt-tiko-false-trail',
              label: '[Deception Route] Help Tiko plant a false runaway note so Frog-Foot’s lookouts think he bolted south while Ayo hides him safely.',
              tone: 'Clever',
              skill: 'deception',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_alchemy_complete',
              choice: {
                id: 's5_tiko_fate',
                value: 'false_trail',
                summary: 'Planted a clever decoy trail fooling Frog-Foot’s lookouts while securing Tiko’s testimony safely with the Chime-Ringers.',
                traits: ['clever', 'tactical'],
              },
              outcomes: {
                success:
                  'Your false harbor manifest sends marsh scouts chasing shadows downriver while Tiko rests safely behind Chime-Ringer shutters! (Commission 1 Complete!)',
                failure:
                  'The decoy buys just enough dusk cover for Ayo’s watch-boat to slip Tiko safely across the canal! (Commission 1 Complete!)',
              },
            },
          ],
        },
      },
    },

    // Note: Ensure s5_tiko_smuggled_safe ALSO marks s5_alchemy_complete cleanly via a brief bridge or let's set completionFlag on s5-tiko-interrogation!
    // Actually, let's check: ConversationNode doesn't have completionFlag, only setsFlag on options — so let's make BOTH options set a shared flag OR link s5-tiko-interrogation -> s5-alchemy-wrap exploration/hub? Wait: even cleaner, let's make opt-tiko-smuggle set `s5_alchemy_complete` AND record `s5_tiko_fate = smuggled_safe` in `choice`! Let's fix that right below by keeping `s5_alchemy_complete` on BOTH options so both routes unlock the hub debrief cleanly!

    // ── COMMISSION 2: FLOODED WORKSHOP (COMMUNITY REPAIR RITUAL) ─────────────

    's5-potter-workshop': {
      id: 's5-potter-workshop',
      type: 'exploration',
      title: 'Master Potter Amadi’s Dissolved Canal Wall',
      location: 'Kafira Northeast Ring · Amadi’s Pottery Studio',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'short_only',
      narration:
        'Knee-deep turquoise water sloshes across the kiln yard of **Master Potter Amadi**, where twenty years of hand-thrown terracotta jars float precariously near a jagged six-foot hole eaten straight through the stone canal levee! Acrid pale foam hisses along the mortar—the exact same caustic formic acid you smelled in the Old Storeroom Wing. Amadi stands ankle-deep hauling wet clay bags with tear-streaked grit: "If the noon tide hits before we brace this breach, the whole block’s kilns will wash into the canal!"',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'First shore up the collapsing levee wall, then lead the neighborhood in a joyful Community Repair ritual!',
      hotspots: [
        {
          id: 'hs-s5-shore-up',
          label: 'Shore Up the Acid-Eaten Canal Wall',
          description:
            'Neutralize the lingering formic acid with chalk lime and wedge cedar bracing beams before the noon surge hits.',
          skill: 'crafting',
          dc: 20,
          timeMinutes: 20,
          setFlagOnSuccess: 's5_levee_shored',
          outcomes: {
            criticalSuccess:
              'Your quick lime-paste neutralizes the caustic hiss on contact—and your angled cedar shoring holds the turquoise tide back like iron! You also bottle a sample matching the Old Storeroom Wing acid.',
            success:
              'With straining shoulders and tight timber wedges, you stop the canal wall from collapsing further—buying time for a full Community Repair ritual!',
            failure:
              'Water surges past your boots as a second brick tumbles loose, yet you jam enough cedar planks into the gap to hold until neighbors arrive.',
          },
        },
        {
          id: 'hs-s5-community-repair',
          label: 'Lead the Community Repair Ritual with Neighbors & Chime-Ringers',
          description:
            'Ring three steady notes on your watch-chime and conduct Kafira’s cherished cooperative restoration magic, turning forty neighbors’ hands into seamless living stone.',
          skill: 'diplomacy',
          dc: 19,
          timeMinutes: 60,
          setFlagOnSuccess: 's5_community_ritual_triumph',
          lootFound: {
            name: 'Master Amadi’s Glazed Sunbird Teapot & Neighborhood Favor',
            gpValue: 45,
            description: 'A masterpiece ceramic gift celebrating the neighborhood’s restored levee wall.',
          },
          outcomes: {
            criticalSuccess:
              'A joyous work-song swells up the canal bank as bakers, weavers, Chime-Ringers, and Sunbough scholars pass dressed stone hand-to-hand! Golden ritual threads knit the levee stronger than the day it was built—and Master Amadi weeps with pride, naming your cohort honored guests of the Kiln Ward!',
            success:
              'Laughing and singing together, forty neighbors seal the breach seamlessly before high tide, earning lasting Chime-Ringer praise across Kafira.',
            failure:
              'The magic flickers unevenly, leaving a patched but sturdy mortar seam—still plenty strong to save every kiln on the block!',
          },
        },
      ],
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-kafira-hub',
      nextLabel: 'Return to Kafira Civic Board (Commission 2 Complete)',
      derivedFlags: [{ requiresAll: [], setsFlag: 's5_workshop_repaired' }],
    },

    // ── COMMISSION 3: BUSKER WOES & RETHOR'S GANG SHACK ──────────────────────

    's5-busker-clue': {
      id: 's5-busker-clue',
      type: 'exploration',
      title: 'Tracing the Canal Busker Robberies',
      location: 'Kafira Outer Trail · Approaching Rethor’s Shack',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.rethsShack.url,
      restAvailability: 'short_only',
      narration:
        'Following tearful reports from street drummers and harpists whose heirloom instruments were snatched along the north canal bridges, Chime-Ringer scouts tracked the lizardfolk thieves to **Rethor’s timber-and-plaster shack** just past the palm-ringed garden wall. Worse, a whisper from the docks warns that **Lady Frog-Foot** plans to send marsh assassins to silence Rethor by Day 3 for drawing too much heat—move fast to recover the instruments and capture their tribute ledger alive!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Scout the shack’s windows or eavesdrop on the firepit hall before breaching Rethor’s hideout.',
      hotspots: [
        {
          id: 'hs-s5-rethor-scout',
          label: 'Peer Through the Eastern Dining Alcove Shutters',
          description:
            'Count the lizardfolk gang members around the central stone firepit and spot where the stolen instruments are stacked.',
          skill: 'stealth',
          dc: 19,
          timeMinutes: 10,
          setFlagOnSuccess: 's5_rethor_scouted',
          outcomes: {
            criticalSuccess:
              'Clean recon! Three armed lizardfolk are arguing around the central firepit—Rethor is nervously stuffing silver coins and a folded **Marsh Queen tribute ledger** into a southeast barrel while stacks of stolen lutes and brass chimes sit untouched on the north shelf!',
            success:
              'You spot three armed lizardfolk gathered near the firepit and note both the front and north exit doors.',
            failure:
              'A dry palm frond crunches beneath your boot—shouts erupt inside the shack as claws scrape for spears!',
          },
        },
      ],
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-rethor-bullies-combat',
      nextLabel: 'Move Into Rethor’s Gang Shack!',
    },

    's5-rethor-bullies-combat': {
      id: 's5-rethor-bullies-combat',
      type: 'combat',
      title: 'The Bully and the Knife',
      location: 'Kafira North Fringe · Rethor’s Hideout',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.rethorBullies),
      victoryFlag: 's5_rethor_bullies_beaten',
      victoryNarration:
        'Quick Sefi’s last trick was to offer to negotiate. It did not work either. In the next room somebody is singing over a frying pan.',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-rethor-cook-combat',
    },

    's5-rethor-cook-combat': {
      id: 's5-rethor-cook-combat',
      type: 'combat',
      title: 'Loka’s Kitchen',
      location: 'Kafira North Fringe · Rethor’s Hideout',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.rethorCook),
      victoryFlag: 's5_rethor_cook_beaten',
      victoryNarration:
        'Loka goes down swinging, and her stew goes down with her. Behind the last door a chair scrapes and a lock clicks shut.',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-rethor-shack-combat',
    },

    's5-rethor-shack-combat': {
      id: 's5-rethor-shack-combat',
      type: 'combat',
      title: 'Raid on Rethor’s Canal-Edge Shack',
      location: 'Kafira North Fringe · Rethor’s Hideout',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.rethorGangShack),
      victoryFlag: 's5_buskers_saved',
      victoryNarration:
        'With Rethor’s crew subdued and handed safely over to arriving Chime-Ringers—saving Rethor’s own skin from the Marsh Queen’s Day-3 hit squad!—you recover every stolen drum, harp, and brass chime alongside a damp tribute ledger showing weekly courier drops heading northeast into **Thieves’ Swamp**! That evening, Kafira’s street performers strike up an impromptu triumph chorus whenever your cohort crosses a bridge.',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-kafira-hub',
    },

    // ── COMMISSION 4: FULL 5-ROUND TALL TAILS STORYTELLING CONTEST ───────────

    's5-tall-tails-contest': {
      id: 's5-tall-tails-contest',
      type: 'conversation',
      title: 'Tell a Tale · The Five-Round Tall Tails Contest',
      location: 'Kafira Harbor Canal · Tall Tails Riverside House',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'short_only',
      introNarration:
        'Paper lanterns glow amber over the crowded mahogany balconies of **Tall Tails Riverside House**, Kafira’s celebrated dining hall and storytelling arena! Tonight’s Golden Crane Cup pits your cohort against four legendary local storytellers: silver-haired **Grandmother Oka** (ancient river myths), booming **Captain Bramble** (outlandish sea yarns), razor-sharp **Silvertongue Nemi** (witty canal satire), and pompous **Chronicler-Rival Daro** (classical verse).\n\nHigh Chronicler Sefu grins from the judges’ rail and taps his jade gavel: "Five rounds! Win the crowd’s heart—not with stiff lectures, but with rhythm, truth, and wonder!"',
      startTurnId: 'tale-round-1',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-kafira-hub',
      turns: {
        'tale-round-1': {
          id: 'tale-round-1',
          speakerName: 'Round 1 of 5 · The Opening Hook (vs. Captain Bramble)',
          speakerRole: 'Tall Tails Stage · Folklorist Contest',
          text: 'Captain Bramble slams his wooden mug down to thunderous laughter after claiming he wrestled a forty-foot river-crab using only a soup ladle! All eyes swing to your cohort—how do you seize the room in your opening stanza?',
          options: [
            {
              id: 'opt-tale-r1-perf',
              label: 'Step onto the lantern-lit dais with a rhythmic clapping cadence—opening with the true story of your first night at Spire Dormitory.',
              skill: 'performance',
              dc: 19,
              setsFlag: 's5_tale_r1_win',
              nextTurnId: 'tale-round-2',
              outcomes: {
                criticalSuccess:
                  'Within three beats, fifty diners are clapping your rhythm in unison! Even Captain Bramble raises his mug in stunned respect! (+2 Story Points)',
                success:
                  'A warm hush settles across the rafters as the crowd leans eagerly forward! (+1 Story Point)',
                failure:
                  'A few diners whisper over their spice-rice, though your steady opening keeps you firmly in the running.',
              },
            },
            {
              id: 'opt-tale-r1-folktale',
              label: 'Invoke the classic riverlands folktale of the Four Hunters who traded bragging for teamwork.',
              skill: 'society',
              dc: 19,
              setsFlag: 's5_tale_r1_win',
              nextTurnId: 'tale-round-2',
              outcomes: {
                success:
                  'Grandmother Oka smiles approvingly at the traditional opening refrain as murmurs of recognition ripple across the room! (+1 Story Point)',
                failure:
                  'A scholarly start—polite applause greets you as the second round begins.',
              },
            },
            {
              id: 'opt-tale-r1-arcana',
              label: 'Weave tiny lantern-smoke illusions of monsoon lightning and spirit masks floating above your palm as you open!',
              skill: 'arcana',
              dc: 19,
              setsFlag: 's5_tale_r1_win',
              nextTurnId: 'tale-round-2',
              outcomes: {
                criticalSuccess:
                  'Gasps of wonder ripple across the balcony as miniature glowing sunbirds circle the rafters in time with your cadence! (+2 Story Points)',
                success:
                  'Shimmering sparks frame your opening stanza cleanly, winning bright applause! (+1 Story Point)',
                failure:
                  'A stray puff of smoke curls early, earning a warm chuckle from Captain Bramble.',
              },
            },
            {
              id: 'opt-tale-r1-tall',
              label: 'Match Captain Bramble’s bravado beat-for-beat—spinning an uproarious yarn of a canal-crab stealing Head Cook Binta’s soup ladle!',
              skill: 'deception',
              dc: 19,
              setsFlag: 's5_tale_r1_win',
              nextTurnId: 'tale-round-2',
              outcomes: {
                success:
                  'Bramble pounds his table roaring with laughter—"Now THAT’S a proper tall tale!"—as the whole taproom cheers! (+1 Story Point)',
                failure:
                  'Bramble grins and shouts a rival punchline, though you’ve won the room’s grin.',
              },
            },
          ],
        },

        'tale-round-2': {
          id: 'tale-round-2',
          speakerName: 'Round 2 of 5 · The Rising Trial (vs. Silvertongue Nemi)',
          speakerRole: 'Tall Tails Stage · Folklorist Contest',
          text: 'Silvertongue Nemi dazzles the balconies with a stinging satirical ballad mocking pompous scholars who trip over their own robes—and winks playfully straight at your Conversant sashes! How do you answer her wit?',
          options: [
            {
              id: 'opt-tale-r2-selfdep',
              label: 'Laugh at yourself first—recount Zahir Slypaw’s mango-tart heckle and chasing Kess’s escaped dorm hen before pivoting to the cavern peril!',
              skill: 'diplomacy',
              dc: 19,
              setsFlag: 's5_tale_r2_win',
              nextTurnId: 'tale-round-3',
              outcomes: {
                criticalSuccess:
                  'Tall Tails ROARS with affectionate laughter—Silvertongue Nemi bows deeply from her seat, completely charmed by your humility! (+2 Story Points)',
                success:
                  'Winning self-deprecating humor turns Nemi’s own audience straight onto your side! (+1 Story Point)',
                failure:
                  'Chuckles mingle with Nemi’s sharp rejoinder, keeping the contest neck-and-neck.',
              },
            },
            {
              id: 'opt-tale-r2-deception',
              label: 'Playfully exaggerate the size of the under-library giant beetles until diners gasp—then grin and admit the true size!',
              skill: 'deception',
              dc: 20,
              setsFlag: 's5_tale_r2_win',
              nextTurnId: 'tale-round-3',
              outcomes: {
                success:
                  'The comedic pause lands like lightning—laughter echoes off the waterfront docks! (+1 Story Point)',
                failure:
                  'Nemi catches your punchline early, earning a cheeky grin from the gallery.',
              },
            },
            {
              id: 'opt-tale-r2-couplet',
              label: 'Answer Nemi in crisp improvised rhyming couplets—playfully roasting her own spotless velvet canal-boots!',
              skill: 'performance',
              dc: 19,
              setsFlag: 's5_tale_r2_win',
              nextTurnId: 'tale-round-3',
              outcomes: {
                success:
                  'Nemi actually blushes and applauds—"Touché, Sunbough!"—as diners drum their palms on every table! (+1 Story Point)',
                failure:
                  'One rhyme stumbles slightly, yet Nemi tips her hat to your nerve.',
              },
            },
            {
              id: 'opt-tale-r2-artisans',
              label: 'Turn her satire into a heartfelt tribute to the potters, weavers, and buskers who teach scholars twice as much as dusty books!',
              skill: 'society',
              dc: 18,
              setsFlag: 's5_tale_r2_win',
              nextTurnId: 'tale-round-3',
              outcomes: {
                success:
                  'Half the working craftspeople in the hall raise their cider cups shouting your praises! (+1 Story Point)',
                failure:
                  'Warm nods ripple through the craft tables as Round 3 approaches.',
              },
            },
          ],
        },

        'tale-round-3': {
          id: 'tale-round-3',
          speakerName: 'Round 3 of 5 · The Moral Twist (vs. Chronicler-Rival Daro)',
          speakerRole: 'Tall Tails Stage · Folklorist Contest',
          text: 'Chronicler-Rival Daro recites a dazzling, flawlessly metered epic about an ancient conqueror crushing every rival under thunder—then challenges you to deliver a deeper moral turn.',
          options: [
            {
              id: 'opt-tale-r3-maren',
              label: '[Book 1 Callback] Tell how mercy and truth disarmed the lonely "Basalt Shade" beneath the roots—proving understanding outlasts raw force.',
              requiresFlag: 's3_maren_surrendered',
              skill: 'diplomacy',
              dc: 17,
              setsFlag: 's5_tale_r3_win',
              nextTurnId: 'tale-round-4',
              outcomes: {
                criticalSuccess:
                  'Pin-drop silence fills the entire dining hall—then a wave of slow, deeply moved applause swells from every table! Daro looks genuinely humbled! (+2 Story Points)',
                success:
                  'Your poignant twist hits the heart of Kafira’s values, earning heartfelt nods from High Chronicler Sefu! (+1 Story Point)',
                failure:
                  'The sincerity shines through, though Daro’s polished meter keeps his fans cheering.',
              },
            },
            {
              id: 'opt-tale-r3-nature',
              label: 'Weave the folktale of the Whispering Parrot—showing how a single overlooked voice can save an entire village.',
              skill: 'nature',
              dc: 19,
              setsFlag: 's5_tale_r3_win',
              nextTurnId: 'tale-round-4',
              outcomes: {
                success:
                  'Vibrant bird-calls and clever pacing make the moral twist unforgettable! (+1 Story Point)',
                failure:
                  'Respectful nods greet your parable as the hall prepares for Round 4.',
              },
            },
            {
              id: 'opt-tale-r3-occult',
              label: 'Recite the eerie twilight fable of the Mirror-Eater who stole so many faces he forgot his own true name!',
              skill: 'occultism',
              dc: 19,
              setsFlag: 's5_tale_r3_win',
              nextTurnId: 'tale-round-4',
              outcomes: {
                criticalSuccess:
                  'A collective shiver sweeps the lantern-lit room—High Chronicler Sefu leans forward, struck by the uncanny resonance of your allegory! (+2 Story Points)',
                success:
                  'Haunting and razor-sharp—Daro’s booming conqueror feels hollow beside your quiet parable! (+1 Story Point)',
                failure:
                  'The eerie mood intrigues the judges, though a few diners look relieved when the lanterns brighten.',
              },
            },
            {
              id: 'opt-tale-r3-craft',
              label: 'Compare Daro’s brittle thunder-king to kiln-fired clay: true strength comes from patient tempering, not shattering rivals.',
              skill: 'crafting',
              dc: 19,
              setsFlag: 's5_tale_r3_win',
              nextTurnId: 'tale-round-4',
              outcomes: {
                success:
                  'Potters and masons along the back rail cheer loudly at the clean metaphor, leaving Daro speechless! (+1 Story Point)',
                failure:
                  'Thoughtful applause greets your comparison as Round 4 is called.',
              },
            },
          ],
        },

        'tale-round-4': {
          id: 'tale-round-4',
          speakerName: 'Round 4 of 5 · Crowd Call-and-Response (vs. Grandmother Oka)',
          speakerRole: 'Tall Tails Stage · Folklorist Contest',
          text: 'Beloved Grandmother Oka rises with gentle grace, weaving a haunting river-lullaby that has half the room swaying softly. Now the judges call for the **Call-and-Response Round**—can you bring every diner’s voice into your story?',
          options: [
            {
              id: 'opt-tale-r4-halima',
              label: '[Halima’s Tip] Lead a lively rhythmic canal-chorus where diners answer each verse like boatmen calling across the locks!',
              requiresFlag: 's5_halima_story_tip',
              skill: 'performance',
              dc: 17,
              setsFlag: 's5_tale_r4_win',
              nextTurnId: 'tale-round-5',
              outcomes: {
                criticalSuccess:
                  'Even the kitchen cooks rush out banging wooden spoons in time! Grandmother Oka laughs with pure joy and joins your chorus herself! (+2 Story Points)',
                success:
                  'The entire riverside terrace sings the lock-keeper’s refrain back to you! (+1 Story Point)',
                failure:
                  'Half the hall catches the refrain warmly, lifting the whole room’s spirit.',
              },
            },
            {
              id: 'opt-tale-r4-chorus',
              label: 'Invite the audience to shout the names of Kafira’s five virtues whenever you raise your spirit mask!',
              skill: 'performance',
              dc: 20,
              setsFlag: 's5_tale_r4_win',
              nextTurnId: 'tale-round-5',
              outcomes: {
                success:
                  'Imagination! Camaraderie! Adaptability! Valor! Knowledge! Five booming cheers rattle the hanging lanterns! (+1 Story Point)',
                failure:
                  'A lively handful of tables shout along enthusiastically, setting up a thrilling finale.',
              },
            },
            {
              id: 'opt-tale-r4-duet',
              label: 'Bow respectfully and invite Grandmother Oka herself to sing the river-line while your cohort weaves a joyful counter-harmony!',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's5_tale_r4_win',
              nextTurnId: 'tale-round-5',
              outcomes: {
                criticalSuccess:
                  'Tears shine in Grandmother Oka’s eyes as your voices entwine—half the balcony rises to hum the harmony together! (+2 Story Points)',
                success:
                  'Turning rivalry into collaboration wins the warmest cheer of the entire evening! (+1 Story Point)',
                failure:
                  'Grandmother Oka smiles gratefully at the generous gesture as the hall readies for the finale.',
              },
            },
            {
              id: 'opt-tale-r4-wildlife',
              label: 'Lead the children on the balcony in playful rain-frog croaks and crown-crane calls between every stanza!',
              skill: 'nature',
              dc: 18,
              setsFlag: 's5_tale_r4_win',
              nextTurnId: 'tale-round-5',
              outcomes: {
                success:
                  'Giggling children turn the whole riverside terrace into a living monsoon chorus! (+1 Story Point)',
                failure:
                  'A burst of joyful chaos fills the balconies before you guide the rhythm cleanly back on beat.',
              },
            },
          ],
        },

        'tale-round-5': {
          id: 'tale-round-5',
          speakerName: 'Round 5 of 5 · The Grand Finale for the Golden Crane Cup',
          speakerRole: 'Tall Tails Stage · Final Judgment',
          text: 'The lanterns burn low and golden as all four rival storytellers stand applauding beside the dais. High Chronicler Sefu lifts the gleaming **Golden Crane Cup**: "Bring your story home, Conversants—give Kafira a final image it will whisper on the monsoon wind for a decade!"',
          options: [
            {
              id: 'opt-tale-r5-finale',
              label: '[Heroic Verse · Performance] Weave your peers, the welcome-walk defense, and Kafira’s living canals into one soaring final verse of shared courage!',
              skill: 'performance',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_tall_tails_complete',
              choice: {
                id: 's5_tall_tails_standing',
                value: 'folklorist_champion',
                summary: 'Dazzled Tall Tails Riverside House across all five rounds of Kafira’s beloved storytelling tournament.',
                traits: ['eloquent', 'inspiring'],
              },
              outcomes: {
                criticalSuccess:
                  'Standing ovation! Diners toss marigold petals onto the stage as Grandmother Oka herself crowns your cohort with the **Golden Crane Story-Cup**, earning Kafira’s Folklorist acclaim and a purse of 60 gp! (Commission 4 Complete!)',
                success:
                  'Thunderous applause crowns your performance as the Golden Crane Cup is placed in your cohort’s hands alongside warm congratulations from all four rival storytellers! (Commission 4 Complete!)',
                failure:
                  'Grandmother Oka takes first by a whisker, yet gifts your cohort the **Honored Voice Ribbon** and insists the whole house toast your heartfelt tale! (Commission 4 Complete!)',
              },
            },
            {
              id: 'opt-tale-r5-neighbors',
              label: '[Civic Heart · Diplomacy] Dedicate your final stanza to Kafira’s everyday neighbors—potters, buskers, ferrymen, and watchers keeping the rings whole.',
              skill: 'diplomacy',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_tall_tails_complete',
              choice: {
                id: 's5_tall_tails_standing',
                value: 'peoples_voice',
                summary: 'Dedicated the Tall Tails grand finale to Kafira’s working neighbors, winning roaring civic affection.',
                traits: ['civic', 'humble'],
              },
              outcomes: {
                criticalSuccess:
                  'The entire riverside dining room rises cheering as Sefu crowns your cohort with the **Golden Crane Story-Cup** and a 60 gp prize purse! (Commission 4 Complete!)',
                success:
                  'Heartfelt applause sweeps the balconies as the Golden Crane Cup is awarded to your cohort! (Commission 4 Complete!)',
                failure:
                  'Even taking a close second behind Grandmother Oka, neighbors buy your cohort’s supper and toast your name across the harbor! (Commission 4 Complete!)',
              },
            },
            {
              id: 'opt-tale-r5-monsoon',
              label: '[Living River · Nature] Close with a hush as quiet as rain falling on lotus leaves—reminding Kafira that river, canopy, and city share one breath.',
              skill: 'nature',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_tall_tails_complete',
              choice: {
                id: 's5_tall_tails_standing',
                value: 'monsoon_poet',
                summary: 'Closed the Tall Tails tournament with a serene river-and-canopy verse praised by Grandmother Oka.',
                traits: ['poetic', 'serene'],
              },
              outcomes: {
                success:
                  'A breathless hush breaks into roaring cheers as Grandmother Oka presents the **Golden Crane Story-Cup** to your cohort! (Commission 4 Complete!)',
                failure:
                  'Grandmother Oka presses her Honored Voice Ribbon into your palm with deep warmth! (Commission 4 Complete!)',
              },
            },
            {
              id: 'opt-tale-r5-wonder',
              label: '[Starlit Finale · Arcana] Conjure a shimmering miniature lantern-canopy of Kafira’s rings floating over the stage on your last line!',
              skill: 'arcana',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_tall_tails_complete',
              choice: {
                id: 's5_tall_tails_standing',
                value: 'starlit_chronicler',
                summary: 'Crowned the Tall Tails finale with shimmering arcane imagery of Kafira’s glowing canal rings.',
                traits: ['wondrous', 'arcane'],
              },
              outcomes: {
                success:
                  'Delighted gasps turn to thunderous applause as High Chronicler Sefu places the **Golden Crane Story-Cup** in your hands! (Commission 4 Complete!)',
                failure:
                  'The glowing canopy fades softly to warm cheers as the house awards you the Honored Voice Ribbon! (Commission 4 Complete!)',
              },
            },
          ],
        },
      },
    },

    // ── COMMISSION 5: GHOST STORIES (PEACEFUL POLTERGEIST + KAELEN) ──────────

    's5-ghost-parley': {
      id: 's5-ghost-parley',
      type: 'conversation',
      title: 'Haunting at Jeweler Toku’s Workshop',
      location: 'Kafira West Ring · Jeweler Toku’s Cottage',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.url,
      restAvailability: 'short_only',
      introNarration:
        'Planar scholar **Master Vira** flags your cohort down outside the shuttered shop of her jeweler friend **Toku**, where rattling silver trays and furious spectral hisses burst through the window! Inside, precious stones orbit wildly around an invisible presence—the anguished spirit of **Cinder-Whisker**, a brave catfolk courier who died years ago when a burglar raided Toku’s vault.\n\n"Wait!" whispers Master Vira from the doorway. "She isn’t a mindless monster—something woke her grief this week! Try speaking to her before raising your weapons!"',
      startTurnId: 'turn-ghost-voice',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-poltergeist-combat',
      turns: {
        'turn-ghost-voice': {
          id: 'turn-ghost-voice',
          speakerName: 'Cinder-Whisker (Catfolk Poltergeist)',
          speakerRole: 'Restless Spirit in the Jeweler’s Shop',
          text: 'A silver chasing-hammer hovers inches from your nose as a rasping, heartbroken voice echoes from the ceiling beams: *"Thief! Liar! Where is the rainbow cat?! He swore he’d keep it safe—he sold my honor to the swamp!!"*',
          isTopicHub: true,
          hubPrompt: 'Reach Cinder-Whisker through empathy, occult insight, or sense motive to resolve the haunting peacefully!',
          options: [
            {
              id: 'opt-ghost-sense',
              label: '[Sense Motive] Listen closely—is she angry at Jeweler Toku, or at someone else who betrayed a promise?',
              topicTag: 'Sense Motive',
              dc: 19,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's5_ghost_betrayal_spotted',
              outcomes: {
                success:
                  'She’s NOT blaming Toku! Every thrown hammer carefully misses Toku’s heirloom portrait—her fury is aimed at the man who stole Toku’s **bismuth leopard figurine** ("the rainbow cat") and recently sold it to the swamp gang!',
                failure:
                  'Her spectral grief fills the room like static, making it hard to separate past theft from present rage.',
              },
            },
            {
              id: 'opt-ghost-empathy',
              label: '[Peaceful Resolution] Lower your weapons, speak softly to Cinder-Whisker, and vow on your Sunbough spirit masks to track down the stolen bismuth leopard!',
              tone: 'Compassionate',
              skill: 'diplomacy',
              dc: 19,
              setsFlag: 's5_cinder_whisker_calmed',
              nextTurnId: 'turn-ghost-verdict',
              outcomes: {
                criticalSuccess:
                  'Every floating gemstone drifts gently back onto Toku’s velvet workbench! A translucent, silver-furred catfolk figure shimmers into view and bows deeply: *"Blessed scholars... find fallen **Merchant Kaelen** in the northwest ring. He stole the bismuth leopard the night I fell—and traded it to the Marsh Queen for gambling coin!"*',
                success:
                  'The whirling tools clatter softly to the floorboards as Cinder-Whisker’s voice steadies into tearful gratitude: *"Find **Merchant Kaelen**... make him tell you where in Thieves’ Swamp my rainbow leopard waits!"*',
                failure:
                  'Grief overwhelms her fragile control—"Empty promises from the living!"—and a storm of flying silver files erupts across the room!',
              },
            },
            {
              id: 'opt-ghost-occult',
              label: '[Occult Ritual] Attune your voice to the spiritual tether binding her to the workshop and soothe her torment.',
              tone: 'Scholarly',
              skill: 'occultism',
              dc: 20,
              setsFlag: 's5_cinder_whisker_calmed',
              nextTurnId: 'turn-ghost-verdict',
              outcomes: {
                success:
                  'Your steady occult cadence calms the poltergeist’s storm! Cinder-Whisker whispers the name **Merchant Kaelen** and fades peacefully to await justice.',
                failure:
                  'The psychic backlash snaps tight—you’ll have to subdue the raging poltergeist before you can investigate!',
              },
            },
            {
              id: 'opt-ghost-religion',
              label: '[Religion] Speak a solemn riverlands blessing honoring Cinder-Whisker’s loyalty in defending Toku’s vault.',
              tone: 'Reverent',
              skill: 'religion',
              dc: 19,
              setsFlag: 's5_cinder_whisker_calmed',
              nextTurnId: 'turn-ghost-verdict',
              outcomes: {
                criticalSuccess:
                  'Warm amber light softens the chill in the workshop as Cinder-Whisker bows her head gratefully: *"Thank you... find **Merchant Kaelen** in the northwest ring—he broke his oath and sold the rainbow leopard to Thieves’ Swamp!"*',
                success:
                  'The rattling chisels settle gently onto the floor as Cinder-Whisker whispers **Merchant Kaelen’s** name.',
                failure:
                  'Her anguish flares hotter than the rite can hold—silver files whirl upward in fury!',
              },
            },
            {
              id: 'opt-ghost-craft',
              label: '[Crafting] Hold up one of Toku’s matching bismuth settings and vow to recognize and retrieve every facet of the missing leopard.',
              tone: 'Respectful',
              skill: 'crafting',
              dc: 19,
              setsFlag: 's5_cinder_whisker_calmed',
              nextTurnId: 'turn-ghost-verdict',
              outcomes: {
                success:
                  'The spinning bismuth shards halt midair, shimmering softly! *"You know true craft... then find **Merchant Kaelen** and bring Toku’s leopard home!"*',
                failure:
                  'She hisses in despair—"Words won’t bring back stolen stone!"—as tools fly across the room!',
              },
            },
            {
              id: 'opt-ghost-banish',
              label: 'Stand between Toku and the flying tools and prepare to banish the poltergeist by force.',
              tone: 'Direct',
              nextTurnId: 'turn-ghost-verdict',
              outcomes: {
                success:
                  'With a furious spectral yowl, chisels and silver ingots hurl through the air!',
              },
            },
          ],
        },

        'turn-ghost-verdict': {
          id: 'turn-ghost-verdict',
          speakerName: 'Jeweler Toku’s Workshop',
          speakerRole: 'Crossroads of Mercy or Exorcism',
          text: 'Jeweler Toku peeks out from behind the doorframe as the dust settles around his iridescent bismuth pendants.',
          options: [
            {
              id: 'opt-ghost-ask-toku',
              label: '[Ask Toku] "What was your history with Merchant Kaelen—and why did Cinder-Whisker care so deeply about that leopard?"',
              tone: 'Empathetic',
              stayOnTurn: true,
              setsFlag: 's5_toku_history_heard',
              outcomes: {
                success:
                  'Toku wipes his spectacles sadly: "Cinder-Whisker guarded my vault like family, and Kaelen used to be my closest patron before gambling debts hollowed him out. Bring that leopard home so she can finally rest."',
              },
            },
            {
              id: 'opt-ghost-ask-vira',
              label: '[Ask Master Vira] "Can you lay a gentle ward over Toku’s workshop while we confront Kaelen?"',
              tone: 'Protective',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Master Vira nods warmly, tracing a calming chalk threshold along the lintel: "Toku will be completely safe here until you return."',
              },
            },
            {
              id: 'opt-ghost-continue',
              label: 'Accept Toku’s bismuth clue-pendant and proceed to confront Merchant Kaelen.',
              concludesConversation: true,
              outcomes: {
                success:
                  'Toku presses an iridescent bismuth clue-pendant into your palm, pointing northwest toward fallen Merchant Kaelen’s manor.',
              },
            },
          ],
        },
      },
    },

    's5-poltergeist-combat': {
      id: 's5-poltergeist-combat',
      type: 'combat',
      title: 'Haunting at Jeweler Toku’s Workshop',
      location: 'Kafira West Ring · Jeweler Toku’s Cottage',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.jewelerPoltergeist),
      victoryFlag: 's5_poltergeist_subdued',
      victoryNarration:
        'As the turbulent telekinetic storm subsides, Cinder-Whisker’s fading whisper echoes softly through the rafters—*"Kaelen... stole the rainbow leopard... sold it to the swamp..."*—giving you the exact name you need to bring her permanent rest!',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-kaelen-guards-combat',
    },

    's5-kaelen-guards-combat': {
      id: 's5-kaelen-guards-combat',
      type: 'combat',
      title: 'Kaelen’s Hired Guards',
      location: 'Kafira Northwest Ring · Kaelen’s Faded Manor',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.kaelenGuards),
      victoryFlag: 's5_kaelen_guards_passed',
      victoryNarration:
        'The guards call it a day rather than a defeat, and one of them holds the door for you. Kaelen is standing at the top of the stairs. He has heard everything.',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-kaelen-confrontation',
    },

    's5-kaelen-confrontation': {
      id: 's5-kaelen-confrontation',
      type: 'conversation',
      title: 'Confronting Fallen Merchant Kaelen',
      location: 'Kafira Northwest Ring · Kaelen’s Faded Manor',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'short_only',
      introNarration:
        'Peeling gilt shutters hang crookedly across the once-proud home of **Merchant Kaelen**, who squandered his trading house on canal wagers. When your cohort knocks holding Toku’s iridescent bismuth pendant, Kaelen opens the door a crack wearing a threadbare velvet dressing gown—and his pale face drains of all color.',
      startTurnId: 'turn-kaelen-denial',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-kafira-hub',
      turns: {
        'turn-kaelen-denial': {
          id: 'turn-kaelen-denial',
          speakerName: 'Merchant Kaelen',
          speakerRole: 'Guilt-Ridden Former Importer',
          text: '"Sunbough Conversants? Look, if the canal guild sent you about my harbor dues, tell them the ledger is already settled! I have no idea why you’re waving some shiny bauble on my doorstep—I haven’t dealt in exotic statuary in years!"',
          options: [
            {
              id: 'opt-kaelen-sense-motive',
              label: '[Sense Motive] Watch his trembling hands dart toward the faded velvet cushion where a heavy figurine used to sit.',
              topicTag: 'Sense Motive',
              dc: 19,
              isSecret: true,
              checkAction: 'sense-motive',
              setsFlag: 's5_kaelen_caught_lying',
              nextTurnId: 'turn-kaelen-guilt',
              outcomes: {
                criticalSuccess:
                  'Crystal clear! There is a fresh dust-free leopard-shaped outline on the velvet mantel behind him—and an unmistakable swamp-reed smudge on his ledger beside a fresh receipt signed with a webbed-foot wax stamp!',
                success:
                  'His eyes flicker involuntarily to an empty velvet stand on the parlor shelf—he only parted with the bismuth leopard within the last week!',
                failure:
                  'His voice cracks awkwardly as you hold the bismuth pendant closer, revealing he recognizes Jeweler Toku’s handiwork immediately.',
              },
            },
            {
              id: 'opt-kaelen-speak-cinder',
              label: 'Tell him gently about Cinder-Whisker’s restless vigil in Toku’s shop—and that only the truth will give the spirit peace.',
              tone: 'Empathetic',
              nextTurnId: 'turn-kaelen-guilt',
              outcomes: {
                success:
                  'At the mention of the fallen catfolk bodyguard, Kaelen’s shoulders slump completely and he steps back from the doorway.',
              },
            },
            {
              id: 'opt-kaelen-law',
              label: '[Society] Cite Kafira’s Guild Restitution Code—concealing stolen vault goods carries double the sentence of voluntary return.',
              tone: 'Measured',
              skill: 'society',
              dc: 18,
              nextTurnId: 'turn-kaelen-guilt',
              outcomes: {
                success:
                  'Kaelen swallows hard, realizing denial will bury what little remains of his family name, and gestures you weakly inside.',
                failure:
                  'He tries to bluster about merchant privilege before his knees visibly give out under his own guilt.',
              },
            },
            {
              id: 'opt-kaelen-marsh-threat',
              label: '[Intimidation] Hold up the Marsh Queen’s swamp-reed twine: "Lady Frog-Foot silences indebted merchants—talk now before her runners visit!"',
              tone: 'Blunt',
              skill: 'intimidation',
              dc: 19,
              nextTurnId: 'turn-kaelen-guilt',
              outcomes: {
                success:
                  'Kaelen goes gray as ash, slamming the street latch shut behind you so no marsh scout sees him break down!',
                failure:
                  'He tries to slam the door, only to stop dead at the gleam of Toku’s bismuth pattern in your hand.',
              },
            },
            {
              id: 'opt-kaelen-bluff',
              label: '[Deception] Bluff smoothly: "Bell-Captain Ayo already logged a dockside witness who saw your servant hand the leopard to a frog-kin courier."',
              tone: 'Sly',
              skill: 'deception',
              dc: 19,
              nextTurnId: 'turn-kaelen-guilt',
              outcomes: {
                success:
                  '"No—I handed it over myself at moonrise!" Kaelen blurts out before clapping both hands over his mouth in despair!',
                failure:
                  'He blinks suspiciously—"I didn’t send a servant!"—yet the slip already cracks his facade wide open.',
              },
            },
          ],
        },

        'turn-kaelen-guilt': {
          id: 'turn-kaelen-guilt',
          speakerName: 'Merchant Kaelen',
          speakerRole: 'Broken Former Importer',
          text: '"Toku’s bismuth pattern... oh no. Oh no, please tell me she isn’t back! I never meant for that brave catfolk guard to get hurt years ago—I just panicked when my debts came due last week and traded the bismuth leopard to **Lady Frog-Foot** to clear my ledger!"',
          options: [
            {
              id: 'opt-kaelen-compassion',
              label: '[Empathetic · Diplomacy] Urge Kaelen to face his guilt honestly—tell us exactly where Lady Frog-Foot keeps her hoard, then make restitution to Toku.',
              tone: 'Principled',
              skill: 'diplomacy',
              dc: 18,
              concludesConversation: true,
              setsFlag: 's5_ghost_complete',
              noticesSeedId: 'seed-b2-bismuth-leopard',
              choice: {
                id: 's5_kaelen_outcome',
                value: 'atonement',
                summary: 'Convinced guilt-ridden Merchant Kaelen to confess where the bismuth leopard sits in Thieves’ Swamp and begin making amends to Toku.',
                traits: ['just', 'empathetic'],
              },
              outcomes: {
                success:
                  'Tears spilling down his cheeks, Kaelen draws you a hasty map of the **northeast octagonal hall in Thieves’ Swamp** where Lady Frog-Foot displays the bismuth leopard—and walks voluntarily back to apologize to Jeweler Toku! (Commission 5 Complete!)',
                failure:
                  'Shamed and trembling, Kaelen still spills the location of the bismuth leopard inside Lady Frog-Foot’s octagonal swamp hall before shutting his door in misery. (Commission 5 Complete!)',
              },
            },
            {
              id: 'opt-kaelen-stern',
              label: '[Lawful · Intimidation] Demand Kaelen’s full written confession for the Chime-Ringers and every scrap he knows about the Marsh Queen’s hideout!',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's5_ghost_complete',
              noticesSeedId: 'seed-b2-bismuth-leopard',
              choice: {
                id: 's5_kaelen_outcome',
                value: 'stern_justice',
                summary: 'Extracted a full signed confession from Merchant Kaelen exposing the bismuth leopard’s location in Thieves’ Swamp.',
                traits: ['stern', 'lawful'],
              },
              outcomes: {
                success:
                  'Kaelen signs the Chime-Ringer statement on the spot and confirms Lady Frog-Foot keeps the bismuth leopard locked inside her octagonal hall in Thieves’ Swamp! (Commission 5 Complete!)',
                failure:
                  'Even stuttering defensively, Kaelen lets slip that Lady Frog-Foot stashed the bismuth leopard in her northeast swamp hall. (Commission 5 Complete!)',
              },
            },
            {
              id: 'opt-kaelen-intel-deal',
              label: '[Civic Bargain · Society] Offer to speak for leniency before the magistrate if Kaelen hands over every Marsh Queen courier note and drop-off route.',
              tone: 'Strategic',
              skill: 'society',
              dc: 18,
              concludesConversation: true,
              setsFlag: 's5_ghost_complete',
              noticesSeedId: 'seed-b2-bismuth-leopard',
              choice: {
                id: 's5_kaelen_outcome',
                value: 'informant_deal',
                summary: 'Traded a plea for judicial leniency to obtain Kaelen’s complete courier ledger and Thieves’ Swamp floor sketch.',
                traits: ['strategic', 'civic'],
              },
              outcomes: {
                success:
                  'Kaelen eagerly empties his locked desk drawer—handing over both the Thieves’ Swamp hall layout and Frog-Foot’s canal toll ciphers! (Commission 5 Complete!)',
                failure:
                  'Though he already burned his letters, Kaelen sketches the northeast octagonal hall in Thieves’ Swamp clearly for your cohort. (Commission 5 Complete!)',
              },
            },
            {
              id: 'opt-kaelen-restorative',
              label: '[Restorative Justice] Broker a formal debt-repayment bond so Kaelen works off Toku’s losses and helps fund a memorial shrine for Cinder-Whisker.',
              tone: 'Restorative',
              concludesConversation: true,
              setsFlag: 's5_ghost_complete',
              noticesSeedId: 'seed-b2-bismuth-leopard',
              choice: {
                id: 's5_kaelen_outcome',
                value: 'restorative_bond',
                summary: 'Arranged for Kaelen to fund Cinder-Whisker’s memorial and repay Jeweler Toku while mapping the bismuth leopard’s hiding place.',
                traits: ['restorative', 'merciful'],
              },
              outcomes: {
                success:
                  'Sobbing with unexpected relief, Kaelen signs the bond immediately and marks Lady Frog-Foot’s octagonal hall on your Kafira canal map! (Commission 5 Complete!)',
              },
            },
          ],
        },
      },
    },

    // ── COMMISSION 6: OOZING INTO TROUBLE (CARNIVOROUS GARDENS) ──────────────

    's5-gardens-intro': {
      id: 's5-gardens-intro',
      type: 'conversation',
      title: 'Conspiracy Theories in the Carnivorous Gardens',
      location: 'Kafira Northwest Ring · The Carnivorous Gardens',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
      restAvailability: 'short_only',
      introNarration:
        'At the vine-draped stone archway of Kafira’s famed **Carnivorous Gardens**, eccentric Sunbough lecturer **Lecturer Zaro** paces furiously waving three rolls of parchment covered in red string while his calm, mud-booted sister **Botanist Sela** trims blackened leaves with brass shears.\n\n"HA! I TOLD EVERYONE!" Lecturer Zaro crows the moment he sees your cohort. "Sela laughed when I said secret canal-serpents were dumping weird acid into the drains—and now LOOK! Our prized Snapping Flytraps are sick, and glowing acid jellies are crawling right out of their roots!"',
      startTurnId: 'turn-zaro-sela',
      returnNodeId: 's5-kafira-hub',
      nextNodeId: 's5-gardens-flytraps-combat',
      turns: {
        'turn-zaro-sela': {
          id: 'turn-zaro-sela',
          speakerName: 'Botanist Sela & Lecturer Zaro',
          speakerRole: 'Conservatory Curators',
          text: 'Botanist Sela sighs affectionately at her brother and hands you two vials of soothing botanical oil. "For once Zaro’s wild theories aren’t far off—corrosive runoff seeped in from the canal culvert overnight, agitating our giant flytraps and swelling two monstrous oozes around the central gazebo. Please clear them out before the whole botanical collection rots!"',
          options: [
            {
              id: 'opt-gardens-zaro-map',
              label: '[Arcana/Crafting] Inspect Lecturer Zaro’s red-string culvert map—does it actually trace the acid runoff back toward a specific canal estate?',
              tone: 'Analytical',
              skill: 'crafting',
              dc: 19,
              stayOnTurn: true,
              setsFlag: 's5_zaro_culvert_traced',
              outcomes: {
                success:
                  'Beneath three absurd diagrams about "moon-eels," Zaro’s water-flow math is genuinely brilliant: the caustic runoff drained directly down the inner ring culvert from Magistrate-Mayor Asani’s canal quarter!',
                failure:
                  'Zaro’s enthusiastic red yarn crisscrosses the parchment so densely it’s hard to follow without a second hour!',
              },
            },
            {
              id: 'opt-gardens-sela-plants',
              label: '[Nature] Ask Botanist Sela which rare conservatory specimens we should avoid damaging—and what weakens acid-swollen oozes.',
              tone: 'Thoughtful',
              skill: 'nature',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's5_sela_ooze_tips',
              outcomes: {
                success:
                  'Sela beams: "Avoid slashing blades on the amber jelly—bludgeoning and cold break it cleanly without splitting it! And leave the orchid trellises standing if you can!"',
                failure:
                  'Sela advises simply: "Keep off the wet moss near the gazebo drain and watch out for sticky tendrils!"',
              },
            },
            {
              id: 'opt-gardens-agree',
              label: 'Confirm Zaro’s instincts about serpentfolk acid runoff from the Storeroom Wing and step toward the gate!',
              tone: 'Candid',
              nextTurnId: 'turn-zaro-vindicated',
              outcomes: {
                success:
                  'Lecturer Zaro pumps both fists skyward—"VINDICATION! Wait till the faculty lounge hears about this!"—as Sela unlocks the mossy conservatory gate.',
              },
            },
            {
              id: 'opt-gardens-calm-sela',
              label: 'Reassure Sela gently without feeding Zaro’s wildest theories and ask her to unlock the courtyard archway.',
              tone: 'Measured',
              nextTurnId: 'turn-zaro-vindicated',
              outcomes: {
                success:
                  'Sela gives you a deeply grateful smile as she slides the iron latch back while Zaro mutters triumphantly behind his scroll-tubes.',
              },
            },
          ],
        },
        'turn-zaro-vindicated': {
          id: 'turn-zaro-vindicated',
          speakerName: 'Botanist Sela',
          speakerRole: 'Head Botanist · Carnivorous Gardens',
          text: '"Watch your footing around the curved stone gazebo—the first two snapping flytraps are thrashing wildly beside a luminous amber jelly!"',
          options: [
            {
              id: 'opt-gardens-apply-oil',
              label: 'Coat your boots and hems with Sela’s soothing botanical oil to keep stray acid splashes at bay, then advance!',
              tone: 'Prepared',
              concludesConversation: true,
              setsFlag: 's5_gardens_oil_applied',
              outcomes: {
                success:
                  'Scented with crushed aloe and lime-ash, your cohort steps smoothly onto the mossy flagstones as the flytraps lunge!',
              },
            },
            {
              id: 'opt-gardens-post-zaro',
              label: 'Have Lecturer Zaro ring a warning chime at the street arch so curious shoppers stay clear, then move in!',
              tone: 'Protective',
              concludesConversation: true,
              outcomes: {
                success:
                  'Zaro salutes solemnly with a scroll-tube to guard the street archway as your cohort engages the mutated garden predators!',
              },
            },
            {
              id: 'opt-gardens-enter',
              label: 'Advance directly into the Carnivorous Gardens to contain the flytraps and oozes!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Heavy vine-stems whip across the flagstones as the mutated garden predators surge forward!',
              },
            },
          ],
        },
      },
    },

    's5-gardens-flytraps-combat': {
      id: 's5-gardens-flytraps-combat',
      type: 'combat',
      title: 'Agitated Flytraps & Acidic Jelly',
      location: 'The Carnivorous Gardens · Outer Courtyard',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.gardensFlytrapOozes),
      victoryFlag: 's5_gardens_wave1_cleared',
      victoryNarration:
        'What is left of the jellies soaks into the gravel. The two flytraps are badly eaten from the inside, but a careful healer could still save them. Further in, past the pitcher plants, something smells very much worse.',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-gardens-sewer-combat',
    },

    's5-gardens-sewer-combat': {
      id: 's5-gardens-sewer-combat',
      type: 'combat',
      title: 'The Broken Grate',
      location: 'The Carnivorous Gardens · Central Gazebo',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.gardensSewerOoze),
      victoryFlag: 's5_gardens_sewer_cleared',
      victoryNarration:
        'The ooze slumps back through the broken grate and stops moving. The smell will be here for a month. Ahead, the gazebo’s roof has begun to drip.',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-gardens-verdurous-combat',
    },

    's5-gardens-verdurous-combat': {
      id: 's5-gardens-verdurous-combat',
      type: 'combat',
      title: 'Heart of the Bloom: Verdurous Ooze',
      location: 'The Carnivorous Gardens · Central Gazebo',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.gardensVerdurousOoze),
      victoryFlag: 's5_gardens_cleared',
      noticesSeedOnVictoryId: 'seed-b2-acid-dumping',
      victoryNarration:
        'With the Verdurous Ooze dispersed and the canal culvert plugged cleanly with neutralizing lime, Botanist Sela beams gratefully and presses a Greater Elixir of Life into your pack—while Lecturer Zaro scribbles frantic diagrams connecting the acid runoff straight to your Storeroom Wing discoveries! (Commission 6 Complete!)',
      allowPostCombatRecovery: true,
      nextNodeId: 's5-kafira-hub',
    },

    // ── SESSION 5 DEBRIEF (LEVEL 5 -> 6) ─────────────────────────────────────

    's5-debrief': {
      id: 's5-debrief',
      type: 'debrief',
      title: 'Book 2, Chapter 2A Complete · Champions of Kafira’s Canals',
      location: 'Kafira Chime-Ringer Watch Post',
      baseSummary:
        'You have completed Session 5 (Book 2, Chapter 2A: Service to Kafira)! Across all six civic commissions—the five-stage Bazaar-to-Gardens Chase, Master Potter Amadi’s Community Repair ritual, the timely raid on Rethor’s Gang Shack, the five-round Tall Tails storytelling triumph, Cinder-Whisker’s poignant ghost mystery, and the Carnivorous Gardens ooze purge—your cohort earned the lasting trust of Kafira’s citizens and Chime-Ringers, reaching Level 6. Yet every trail points toward a darker escalation: arson marks blazing across campus walls, drakes raiding the falls, and Lady Frog-Foot’s fortress in Thieves’ Swamp.',
      xpAward: 820,
      setsFlag: 's5_all_commissions_done',
      goldAwardPerPc: 95,
      reputationAward: 10,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Next in Session 6 (Book 2, Chapter 2B · Trials of Kafira, Levels 6–7): Confront the vengeful pyromancer Furnace-Pot Uba, relocate Cascade Falls’ Jungle Drakes nonlethally, arrest Lady Frog-Foot ("The Marsh Queen") alive in Thieves’ Swamp, and survive the assassin’s ambush at Woodcarver Gona’s yard!',
    },
  },
};
