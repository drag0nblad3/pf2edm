import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK1_ENCOUNTER_MAP } from './encounters';
import { SUNBOUGH_MAPS } from './maps';
import { S3_BEETLE_CIPHER_PUZZLE } from './crossBookMysteries';

/**
 * Book 1, Chapter 3: Stone-Cast Shadows & Campus Defense (Levels 3–4).
 * Story-rich Book 1 finale featuring a 4-turn descent council reacting to
 * Chapter 1–2 clues, peer hatch-watch choices, courier leshy rescue dialogue,
 * a dramatic 3-turn confrontation with Maren Stonevein (the Basalt Shade) with
 * a clue-gated peaceful surrender route, and the Welcome Walk Griffon Defense.
 */
export const SUNBOUGH_SESSION_3_CAVERNS: SessionModule = {
  id: 'sunbough-s3-caverns',
  schemaVersion: 2,
  sessionNumber: 3,
  title: 'Stone-Cast Shadows & Campus Defense',
  subtitle: 'Book 1 Finale · Under-Library Caverns & Welcome Walk',
  golarionRegion: 'Under-Library Caverns & Welcome Walk · The Sunbough Collegium',
  levelRange: { min: 3, max: 4 },
  advancementXp: 1000,
  downtimeDays: 14,
  ventureCaptain: 'Lore-Keeper Tunde Osei',
  summary:
    'Gather with faculty and Spire Dormitory allies at the root-bound hatch beneath the Tree-Stump Library, delve into the red-clay caverns below campus, free trapped courier scouts, confront embittered earth-shaper Maren Stonevein (the Basalt Shade) through tense parley or steel, and rally on Welcome Walk against diving griffons to earn full Attendant rank.',
  continuityNotes:
    'Completing Chapter 3 finishes Book 1 (Kindled Lessons), determines Maren Stonevein’s fate, uncovers the emerald serpent-knot correspondence from Kafira’s canal district, promotes the cohort to Attendant standing, and bridges directly into Book 2.',
  foreshadowingSeeds: [
    {
      id: 'seed-serpent-seal',
      title: 'Emerald Serpent-Knot Correspondence',
      hintText:
        'A half-burned letter inside Maren Stonevein’s sanctum desk mentions a shadowy benefactor in Kafira’s canal district who promised to stir wider unrest once the Collegium was distracted.',
      originSession: 3,
      status: 'seeded',
      triggerFlag: 's3_basalt_shade_defeated',
    },
    {
      id: 'seed-attendant-charter',
      title: 'Attendant Civic Charter',
      hintText:
        'Visiting municipal envoys on Welcome Walk witness your cohort’s heroism firsthand and petition the Council of Five Houses to assign your cohort to Kafira’s canal wards next term.',
      originSession: 3,
      status: 'seeded',
      triggerFlag: 's3_welcome_walk_saved',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s3-maren-surrender',
      question:
        'You reached past twenty years of bitterness and convinced Maren Stonevein to lay down their staff without lethal bloodshed. As a newly promoted Attendant, what does offering a fallen scholar a chance at atonement mean to you?',
      requiresFlag: 's3_maren_surrendered',
      priority: 15,
      dmNote: 'Rewards unlocking the clue-gated peaceful resolution with Maren Stonevein.',
    },
    {
      id: 'refl-s3-attendant-oath',
      question:
        'Standing beneath emerald-and-marigold banners on Welcome Walk as full Attendants of the Sunbough Collegium, how has your cohort changed since your very first admission interview under the banyan arcade?',
      requiresFlag: 's3_welcome_walk_saved',
      priority: 10,
      dmNote: 'Closes Book 1 and bridges into Book 2 (Spoken on the Song Wind).',
    },
    {
      id: 'refl-s3-hatch-ally',
      question:
        'When the warning horn rang across the canal and you raced back up the library ladder, your Spire Dormitory friends were already waiting at your flanks. Which peer bond carried your cohort farthest through Book 1?',
      requiresFlag: 's3_peers_rallied_walk',
      priority: 8,
      dmNote: 'Celebrates the nine Spire Dormitory peers built up across Chapters 1–3.',
    },
    {
      id: 'refl-s3-basalt-shade',
      question:
        'Maren Stonevein let pride and grief over a failed masking review twist brilliant earth magic into sabotage. What keeps your own cohort anchored when studies, rivalries, or doubts grow hard?',
      priority: 5,
      dmNote: 'Reinforces the academy ethos of cooperative scholarship.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's3-sanctum-parley',
      defaultTargetId: 's3-boss-sanctum-combat',
      targetNodeId: 's3-surface-alarm',
      requiresFlag: 's3_maren_surrendered',
      label: 'Accept Maren Stonevein’s Surrender & Sprint to Welcome Walk as the Alarm Horn Sounds',
      xpReward: 100,
    },
  ],
  startNodeId: 's3-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-23T00:00:00.000Z',
  nodes: {
    's3-briefing': {
      id: 's3-briefing',
      type: 'conversation',
      title: 'Council Beneath the Roots of the Tree-Stump Library',
      location: 'Tree-Stump Library · Sealed Cellar Hatch',
      backdropUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
      npcId: 'mentor-tunde-osei',
      restAvailability: 'full',
      restReason: 'Full overnight rest and fresh daily preparations before descending into the caverns.',
      introNarration:
        'Dawn light filters down the soaring hollowed heartwood of the Tree-Stump Library, casting long amber bars across the stacks. Beside the northwest root alcove, the pried-up cedar trapdoor lies propped open with brass wedges, exhaling cool subterranean air thick with the scent of wet red clay and crushed limestone.\n\nLore-Keeper Tunde Osei kneels by the ladder rim with Instructor Koride beside him, while Amara Kofi, Dario Cipher, and Silken-Dawn Nyala wait quietly at the edge of the reading rug—lanterns, chalk, and bandoliers already strapped across their robes. "The Council of Five Houses has secured the dormitories and Tireless Auditorium," Tunde says steadily. "Sending a full faculty column down those narrow red-clay tunnels would risk a cave-in. Your cohort earned its masks under fire yesterday—now the Collegium asks you to go down into the roots and end this."',
      startTurnId: 'turn-descent',
      returnNodeId: 's3-caverns-hub',
      nextNodeId: 's3-caverns-hub',
      turns: {
        'turn-descent': {
          id: 'turn-descent',
          speakerName: 'Lore-Keeper Tunde Osei & Instructor Koride',
          speakerRole: 'Faculty Mentors · Tree-Stump Library',
          text: '"Before you step onto the cellar rungs, let’s pool everything we’ve learned over the past two months. Who is shaping stone beneath our island—and what supplies do you need at your belts?"',
          isTopicHub: true,
          hubPrompt: 'Connect clues from Chapters 1–2, uncover the saboteur’s identity, and pack field gear.',
          options: [
            {
              id: 'opt-s3-connect-maren',
              label: '[Ch. 2 Clue] Tell Tunde what Instructor Koride and Ndali uncovered about Maren Stonevein’s unfinished mask.',
              tone: 'Insightful',
              requiresAnyFlag: ['s2_koride_maren_hint', 's2_ndali_vision_heard'],
              stayOnTurn: true,
              setsFlag: 's3_suspect_history_known',
              outcomes: {
                success:
                  'A heavy hush falls around the cellar hatch. Tunde closes his eyes briefly, then nods with deep sadness. "You already guessed it... Maren Stonevein. Twenty years ago, Maren was the finest young earth-shaper in a generation—and the loneliest. When they refused to share credit or trust a cohort during their final Masking review, the council deferred their promotion. Maren shattered their own cedar mask, vanished into the storm culverts, and became a ghost story students called the Basalt Shade."',
              },
            },
            {
              id: 'opt-s3-ask-culprit',
              label: 'Press Tunde on who knows the island’s ancient foundation blueprints well enough to pull this off.',
              topicTag: 'Suspect History',
              hiddenIfAnyFlag: ['s3_suspect_history_known'],
              skill: 'society',
              dc: 16,
              stayOnTurn: true,
              setsFlag: 's3_suspect_history_known',
              outcomes: {
                criticalSuccess:
                  'Tunde sighs heavily, rubbing his temples. "I hoped I was wrong, yet every stone-cut matches one signature. Twenty years ago, a brilliant but solitary dwarven earth-mage named Maren Stonevein failed their final Masking review for refusing cooperative scholarship, vanished into the river-clay tunnels, and became the whisper students call the Basalt Shade. If Maren is still down there, their bitterness has festered for two decades."',
                success:
                  'Tunde taps the torn blueprint scrap soberly. "Only one former scholar knew these drainage vaults so intimately: Maren Stonevein, a gifted earth-shaper who stormed away after failing their Masking review twenty years ago. Whispered campus rumors call them the Basalt Shade."',
                failure:
                  'Tunde shakes his head grimly. "Whoever is down there studied these foundations like an architect—likely a former student with a grudge. Watch for shifted stone walls."',
              },
            },
            {
              id: 'opt-s3-share-ch1-skrik',
              label: '[Ch. 1 Clue] Remind the council that Skrik-Tooth’s pugwampis said the stone-walker wasn’t even tolerating gremlins anymore.',
              tone: 'Analytical',
              requiresFlag: 's1_skrik_confession',
              stayOnTurn: true,
              setsFlag: 's3_gremlin_split_known',
              outcomes: {
                success:
                  'Koride’s eyes widen. "That means the pests in the caverns aren’t a disciplined army—they’re agitated, herded insects and scavengers! Stay sharp around the central crossroads and the underground spring."',
              },
            },
            {
              id: 'opt-s3-ask-supplies',
              label: 'Gather emergency lanterns, survey chalk, and faculty signal whistles before descending.',
              topicTag: 'Field Supplies',
              stayOnTurn: true,
              setsFlag: 's3_supplies_packed',
              outcomes: {
                success:
                  'Tunde distributes hooded bullseye lanterns, waterproof chalk sticks, and a gleaming brass faculty whistle. "Two sharp blasts once you reach the surface if campus needs immediate healing wards at Welcome Walk. Keep your footing on wet red clay."',
              },
            },
            {
              id: 'opt-s3-move-verdict',
              label: 'Ask the faculty what judgment they want if we find the saboteur alive down there.',
              nextTurnId: 'turn-maren-verdict',
              outcomes: {
                success:
                  'Lore-Keeper Tunde looks steadily into each of your faces—neither commanding blind mercy nor cold vengeance.',
              },
            },
          ],
        },

        'turn-maren-verdict': {
          id: 'turn-maren-verdict',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Primary Faculty Mentor & Archivist',
          text: '"That choice belongs to the cohort standing face-to-face in the dark," Tunde says quietly. "Maren—or whoever commands these tunnels—endangered first-year initiates inside Tireless Auditorium. Yet the Sunbough Collegium was founded on redemption as much as protection. Tell me before you climb down: what conviction are you carrying into those caverns?"',
          options: [
            {
              id: 'opt-s3-vow-mercy',
              label: '"If we can reach the human beneath the bitterness and bring them back alive to answer—we will try."',
              tone: 'Compassionate',
              setsFlag: 's3_vow_mercy',
              nextTurnId: 'turn-hatch-watch',
              choice: {
                id: 's3_verdict_vow',
                value: 'mercy',
                summary: 'Vowed to seek truth and a chance at peaceful surrender before resorting to lethal force in the caverns.',
                traits: ['merciful', 'principled'],
                note: '{pc} descended into the caverns hoping to save even a bitter former scholar from themselves.',
                dmHook: 'Echoes powerfully if the cohort convinces Maren Stonevein to surrender.',
              },
              outcomes: {
                success:
                  'Tunde’s shoulders ease by a fraction, and a warm light touches his eyes. "Spoken like a true Sunbough Attendant. Just keep your wards up—compassion works best when you survive to offer it."',
              },
            },
            {
              id: 'opt-s3-vow-justice',
              label: '"We’ll listen if they lower their staff, but campus safety comes first—they answer to the Council either way."',
              tone: 'Balanced',
              setsFlag: 's3_vow_justice',
              nextTurnId: 'turn-hatch-watch',
              choice: {
                id: 's3_verdict_vow',
                value: 'justice',
                summary: 'Committed to prioritizing campus safety while offering fair accountability before the Council.',
                traits: ['balanced', 'steadfast'],
                note: '{pc} vowed fair judgment—firm defense first, Council accountability second.',
              },
              outcomes: {
                success:
                  'Instructor Koride nods briskly. "Clear-eyed and fair. Uncover who has been funding or supplying them down there, too—those brass snare-chimes didn’t forge themselves."',
              },
            },
            {
              id: 'opt-s3-vow-unyielding',
              label: '"They sent giant beetles into a room full of first-years. We’re ending this threat permanently."',
              tone: 'Stern',
              setsFlag: 's3_vow_unyielding',
              nextTurnId: 'turn-hatch-watch',
              choice: {
                id: 's3_verdict_vow',
                value: 'unyielding',
                summary: 'Resolved to dismantle the subterranean threat decisively without hesitation.',
                traits: ['fierce', 'protective'],
                note: '{pc} entered the caverns fiercely determined to shield Sunbough at any cost.',
              },
              outcomes: {
                success:
                  'Tunde inclines his head gravely. "I cannot fault fierce devotion to your classmates. Only remember to secure their papers and correspondence—we need to know if this conspiracy reaches beyond our island."',
              },
            },
          ],
        },

        'turn-hatch-watch': {
          id: 'turn-hatch-watch',
          speakerName: 'Your Spire Dormitory Allies',
          speakerRole: 'Amara Kofi, Dario Cipher & Silken-Dawn Nyala',
          text: 'Your classmates step forward beside the trapdoor, clearly unwilling to let you descend without backup above. "We can’t all squeeze down the ladder at once," Amara says briskly, "so pick who holds the library hatch, keeps a line open to faculty, and guards your exit!"',
          options: [
            {
              id: 'opt-s3-watch-amara',
              label: 'Ask Amara Kofi to anchor the hatch with a Sunstorm Warden rapid-response perimeter.',
              tone: 'Tactical',
              concludesConversation: true,
              setsFlag: 's3_delve_begun',
              choice: {
                id: 's3_hatch_watcher',
                value: 'amara',
                summary: 'Placed Amara Kofi in command of the Tree-Stump Library cellar perimeter.',
                traits: ['tactical'],
                note: '{pc} trusted Amara Kofi to hold the library exit and rally campus wardens if trouble surfaced.',
              },
              outcomes: {
                success:
                  'Amara snaps a crisp salute and plants her practice stave beside the trapdoor. "Nothing climbs out behind your backs—and if an alarm sounds on campus, I’ll meet you on Welcome Walk at a dead sprint! Give ’em Sunbough steel!" One by one, you descend into the timber cellar and red-clay caverns.',
              },
            },
            {
              id: 'opt-s3-watch-dario',
              label: 'Ask Dario Cipher to hold the hatch silently, track surface movement, and decode anything you send up.',
              tone: 'Cautious',
              concludesConversation: true,
              setsFlag: 's3_delve_begun',
              choice: {
                id: 's3_hatch_watcher',
                value: 'dario',
                summary: 'Trusted Dario Cipher to guard the library cellar hatch and watch for surface accomplices.',
                traits: ['cautious', 'sharp'],
                note: '{pc} relied on Dario Cipher’s keen eyes above the cellar stairs.',
              },
              outcomes: {
                success:
                  'Dario adjusts his lantern shutter and gives a rare, genuine half-smile. "Smart call. Nobody slips past these shelves unseen—and if you find ciphered correspondence down there, bring it straight up to me. Watch the ceilings." One by one, you descend into the red-clay caverns.',
              },
            },
            {
              id: 'opt-s3-watch-nyala',
              label: 'Ask Silken-Dawn Nyala to keep healing poultices, warm tea, and messenger silk-threads ready at the hatch.',
              tone: 'Warm',
              concludesConversation: true,
              setsFlag: 's3_delve_begun',
              choice: {
                id: 's3_hatch_watcher',
                value: 'nyala',
                summary: 'Asked Silken-Dawn Nyala to anchor the library hatch with healing support and silk-line signals.',
                traits: ['warm', 'collaborative'],
                note: '{pc} placed their safe return in Silken-Dawn Nyala’s steady hands.',
              },
              outcomes: {
                success:
                  'Nyala ties a glowing green silk thread to the top ladder rung and squeezes your wrists warmly. "Tug twice if you need healers or faculty at the top—and come back to us whole, dears! My twins expect a hero story tonight." One by one, you descend into the timbered cellar and red-clay caverns.',
              },
            },
          ],
        },
      },
    },

    's3-caverns-hub': {
      id: 's3-caverns-hub',
      type: 'hub',
      title: 'Under-Library Infested Caverns',
      location: 'Subterranean Red-Clay Tunnels · Below Sunbough Island',
      backdropUrl: SUNBOUGH_MAPS.infestedCaverns.url,
      restAvailability: 'short_only',
      maxShortRests: 3,
      restReason: 'The timber cellar at the top of the stairs allows 10-minute Treat Wounds & Refocus stops, but prolonged camp risks cave-ins.',
      narration:
        'A labyrinth of damp red-clay passages branches outward from the timber basement beneath the Tree-Stump Library. Clear at least four of its wings before stepping up to the carved stone doorway of Maren Stonevein’s southeastern sanctum.',
      maxTimeSegments: 7,
      minTimeSegmentsRequired: 4,
      segmentMinutes: 30,
      climaxNodeId: 's3-sanctum-parley',
      climaxLabel: 'Approach the Carved Stone Sanctum of the Basalt Shade',
      leads: [
        {
          id: 'lead-s3-spring',
          title: 'Glowing Underground Spring',
          location: 'Northwest Caverns (Below Cellar Stairs)',
          category: 'Optional Combat',
          description:
            'Investigate the luminous blue water table feeding the island wells, seal the bathhouse drain pipes, and get past the giant mining bees drowning out every other sound down here.',
          targetNodeId: 's3-spring-explore',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-warroom',
          title: 'Timber War Room & Clay Crossroads',
          location: 'Central Caverns',
          category: 'Investigation',
          description:
            'Inspect the saboteur’s tactical survey table, disarm subterranean snare-chimes, and break up the gremlins’ council of war.',
          targetNodeId: 's3-warroom-explore',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-mine',
          title: 'The Gnawed Tunnels',
          location: 'Northern Diggings',
          category: 'Optional Combat',
          description:
            'Follow the sound of teeth on stone to the passage the gremlins are digging toward the other campus cellars. The first survey team marked something odd on the floor along the way.',
          targetNodeId: 's3-carcass-trap',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-ooze',
          title: 'The Flooded Hollow',
          location: 'Western Pools',
          category: 'Optional Combat',
          description:
            'Cross the cold, wet cavern where the gremlins themselves never stop to drink.',
          targetNodeId: 's3-ooze-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-hive',
          title: 'The Honeyed Hollow',
          location: 'Northeast Galleries',
          category: 'Optional Combat',
          description:
            'Silence the drone for good. Until the hive is dealt with, nobody can hear anything coming down here.',
          targetNodeId: 's3-hive-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-rescue',
          title: 'Caged Campus Scouts & Mascot Alcove',
          location: 'Southwest Storage Alcove',
          category: 'Conversation',
          description:
            'Follow soft chirping and wooden knocking to rescue Bracken the courier leshy and frightened campus messenger owls locked behind a brass-chime latch.',
          targetNodeId: 's3-rescue-pens',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.infestedCaverns.url,
        aspectRatio: '24 / 32',
        startXPct: 26,
        startYPct: 9,
        ambientHint:
          'Faint turquoise bioluminescence pulses from the northern underground spring while red-clay passages wind southeast toward a carved stone sanctum.',
        markers: [
          {
            id: 'mk-s3-spring',
            label: 'Glowing Underground Spring',
            subtitle: 'Bathhouse Drains & Mining Bees',
            kind: 'hub_lead',
            xPct: 30,
            yPct: 26,
            hubLeadId: 'lead-s3-spring',
            targetNodeId: 's3-spring-explore',
          },
          {
            id: 'mk-s3-warroom',
            label: 'Timber War Room',
            subtitle: 'Saboteur Plans & Hive Crossroads',
            kind: 'hub_lead',
            xPct: 44,
            yPct: 46,
            hubLeadId: 'lead-s3-warroom',
            targetNodeId: 's3-warroom-explore',
          },
          {
            id: 'mk-s3-mine',
            label: 'The Gnawed Tunnels',
            subtitle: 'Trapped Passage & Gnagrif Diggers',
            kind: 'hub_lead',
            xPct: 58,
            yPct: 12,
            hubLeadId: 'lead-s3-mine',
            targetNodeId: 's3-carcass-trap',
          },
          {
            id: 'mk-s3-ooze',
            label: 'The Flooded Hollow',
            subtitle: 'Brown Mold & Still Water',
            kind: 'hub_lead',
            xPct: 30,
            yPct: 48,
            hubLeadId: 'lead-s3-ooze',
            targetNodeId: 's3-ooze-combat',
          },
          {
            id: 'mk-s3-hive',
            label: 'The Honeyed Hollow',
            subtitle: 'Mining Bee Hive',
            kind: 'hub_lead',
            xPct: 84,
            yPct: 16,
            hubLeadId: 'lead-s3-hive',
            targetNodeId: 's3-hive-combat',
          },
          {
            id: 'mk-s3-rescue',
            label: 'Southwest Alcove',
            subtitle: 'Bracken the Courier Leshy & Owls',
            kind: 'hub_lead',
            xPct: 22,
            yPct: 76,
            hubLeadId: 'lead-s3-rescue',
            targetNodeId: 's3-rescue-pens',
          },
          {
            id: 'mk-s3-sanctum',
            label: 'Basalt Shade’s Stone Sanctum',
            subtitle: 'Chapter 3 Confrontation & Cavern Boss',
            kind: 'climax',
            xPct: 72,
            yPct: 86,
            targetNodeId: 's3-sanctum-parley',
          },
        ],
      },
    },

    's3-spring-explore': {
      id: 's3-spring-explore',
      type: 'exploration',
      title: 'The Luminous Underground Spring',
      location: 'Under-Library Caverns · Spring Chamber',
      backdropUrl: SUNBOUGH_MAPS.infestedCaverns.url,
      restAvailability: 'short_only',
      narration:
        'Crystal-clear groundwater wells up into a glowing cyan basin directly below the Collegium’s bathhouse drains. Cracked wooden crates bearing Sunbough inventory stamps sit piled along the wet ledge while a drone like a hundred spinning wheels builds in the tunnel behind you.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect the glowing spring or trace the overhead drain pipes before the drone reaches you.',
      hotspots: [
        {
          id: 'hs-s3-spring-water',
          label: 'Test the Luminous Spring Water',
          description:
            'Check whether the saboteur poisoned the Collegium’s clean drinking table or simply tapped its glowing moss.',
          skill: 'nature',
          dc: 16,
          timeMinutes: 10,
          setFlagOnSuccess: 's3_spring_pure',
          outcomes: {
            criticalSuccess:
              'The water is completely pure—natural bioluminescent algae gives it that lantern-blue glow, and splashing it over scrapes soothes fatigue immediately. Whoever lives down here took deliberate care NOT to poison the students’ drinking water!',
            success:
              'Good news: the water table is uncontaminated, though red-clay silt shows fresh burrowing along the eastern wall.',
            failure:
              'The bright mineral shimmer makes it hard to tell from the ledge, though no acrid odor rises from the pool.',
          },
        },
        {
          id: 'hs-s3-spring-drains',
          label: 'Trace the Overhead Drain Pipes',
          description:
            'Follow the bronze pipes bolted to the ceiling to map how vermin climbed into Spire Dormitory and the Kitchen.',
          skill: 'crafting',
          dc: 16,
          timeMinutes: 10,
          setFlagOnSuccess: 's3_pipes_mapped',
          outcomes: {
            success:
              'You pinpoint two pried-open bronze junctions and wedge them tightly with timber shims—no more vermin will crawl up into Spire Dormitory or Head Cook Binta’s kitchen!',
            failure:
              'The pipes run high along the damp clay ceiling, out of easy reach until the chamber is clear.',
          },
        },
      ],
      returnNodeId: 's3-caverns-hub',
      nextNodeId: 's3-spring-combat',
      nextLabel: 'Face Whatever Is Making That Noise',
    },

    's3-spring-combat': {
      id: 's3-spring-combat',
      type: 'combat',
      title: 'The Droning Stairhead',
      location: 'Under-Library Caverns · Spring Basin',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernSpring),
      victoryFlag: 's3_spring_cleared',
      victoryNarration:
        'One bee veers off up the library stairs, the other drops, and in the sudden quiet you can hear gremlins arguing somewhere below. Kess’s missing notebook turns up dry behind the barrels, and in a puddle just past the stairs lies a drowned gremlin with a silver ring on one wrist.',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-caverns-hub',
    },

    's3-carcass-trap': {
      id: 's3-carcass-trap',
      type: 'exploration',
      title: 'Three Curled Centipedes',
      location: 'Under-Library Caverns · Northern Passage',
      backdropUrl: SUNBOUGH_MAPS.infestedCaverns.url,
      restAvailability: 'short_only',
      narration:
        'Three hollow centipede carcasses lie on the passage floor, each curled around a ball of springy wire. Their legs have been filed to points. One careless step would send them whirling around the whole passage.',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Make the wire-sprung carcasses safe before anyone walks past them.',
      requiredAttemptGroups: ['s3-carcasses'],
      trap: {
        name: 'Centipede Carcasses',
        level: 5,
        complex: true,
        traits: ['mechanical', 'trap'],
        group: 's3-carcasses',
        catches: 'party',
        save: 'reflex',
        dc: 22,
        basicSave: true,
        damage: [{ formula: '4d4', type: 'piercing' }],
      },
      hotspots: [
        {
          id: 'hs-s3-carcass-nature',
          label: 'Fold the Carapaces Shut',
          description: 'Bend each shell closed around its wire so the legs cannot pull free.',
          skill: 'nature',
          dc: 23,
          requiredRank: 1,
          targetTraits: ['mechanical', 'trap'],
          timeMinutes: 10,
          exclusiveGroup: 's3-carcasses',
          setFlagOnSuccess: 's3_carcass_trap_disarmed',
          outcomes: {
            criticalSuccess: 'You fold all three shells shut in a row, neat as envelopes.',
            success: 'The shells creak and lock, and the wire inside goes slack.',
            failure: 'The shell is stiffer than it looks and springs open again under your hands.',
            criticalFailure: 'A shell slips and a dozen sharpened legs whip past your ears. You have to wait out the rest from around the corner until the wire is spent.',
          },
        },
        {
          id: 'hs-s3-carcass-thievery',
          label: 'Cut the Springs',
          description: 'Snip each spring where it bears no load.',
          skill: 'thievery',
          checkAction: 'disable-a-device',
          dc: 21,
          requiredRank: 2,
          targetTraits: ['mechanical', 'trap'],
          timeMinutes: 10,
          exclusiveGroup: 's3-carcasses',
          setFlagOnSuccess: 's3_carcass_trap_disarmed',
          outcomes: {
            criticalSuccess: 'Three cuts, three soft clicks, and you pocket the wire.',
            success: 'The last spring parts with a dull twang and nothing flies.',
            failure: 'The spring turns away from the blade. You ease back and look for a better angle.',
            criticalFailure: 'The wire jumps out of your grip and sharpened legs scythe down the passage. You have to wait out the rest from around the corner until the wire is spent.',
          },
        },
        {
          id: 'hs-s3-carcass-go',
          label: 'Hurry Past',
          description: 'Heads down, hands up, and run.',
          springsTrap: true,
          timeMinutes: 1,
          exclusiveGroup: 's3-carcasses',
          outcomes: {
            success: 'Somebody’s heel catches a wire. All three carcasses whirl at once, and sharpened legs scythe down the passage.',
          },
        },
      ],
      returnNodeId: 's3-caverns-hub',
      nextNodeId: 's3-mine-combat',
      nextLabel: 'Follow the Sound of Gnawing',
    },

    's3-mine-combat': {
      id: 's3-mine-combat',
      type: 'combat',
      title: 'The Gnawed Tunnels',
      location: 'Under-Library Caverns · Northern Diggings',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernMine),
      victoryFlag: 's3_mine_cleared',
      victoryNarration:
        'The gnawing stops. By lantern light you can see how close the new passage had come to the cellars of the next hall: a hand’s width of clay, no more.',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-caverns-hub',
    },

    's3-ooze-combat': {
      id: 's3-ooze-combat',
      type: 'combat',
      title: 'The Wrong Puddle',
      location: 'Under-Library Caverns · Flooded Hollow',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernOoze),
      victoryFlag: 's3_ooze_cleared',
      victoryNarration:
        'The grey thing spreads out flat and stops moving. You give the brown mold on the pillar a wide berth, and keep the torches well away from it.',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-caverns-hub',
    },

    's3-hive-combat': {
      id: 's3-hive-combat',
      type: 'combat',
      title: 'The Honeyed Hollow',
      location: 'Under-Library Caverns · Northeast Galleries',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernHive),
      victoryFlag: 's3_hive_cleared',
      victoryNarration:
        'The drone winds down to nothing. For the first time since you came down the stairs you can hear water dripping, gremlins snoring, and somebody pacing on a stone floor a long way off.',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-caverns-hub',
    },

    's3-beastmaster-combat': {
      id: 's3-beastmaster-combat',
      type: 'combat',
      title: 'The Beast-Driver’s Den',
      location: 'Under-Library Caverns · Southwest Storage Alcove',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernBeastmaster),
      victoryFlag: 's3_beastmaster_cleared',
      victoryNarration:
        'Urbel’s whip hits the floor a moment after he does. With nobody left to drive them, the last of the giant insects wander off into the deep tunnels. Bracken peers out from behind the hampers. "Is he gone? He never once fed that fly."',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-caverns-hub',
    },

    's3-warroom-explore': {
      id: 's3-warroom-explore',
      type: 'exploration',
      title: 'The Timber War Room',
      location: 'Under-Library Caverns · Central Timber Chamber',
      backdropUrl: SUNBOUGH_MAPS.infestedCaverns.url,
      restAvailability: 'short_only',
      narration:
        'Rough-hewn cedar beams brace a dry central chamber furnished with a map table, brass survey calipers, and dozens of wax-pinned notes marking every hall on Sunbough Island. Tacked beside the survey map is a torn margin note in tidy dwarven script: *"Just shake the Council’s pride—no student blood."* Beyond the open south archway, the low hum of oversized wings and scratching chitin echoes from the central clay crossroads.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Study the saboteur’s war table or disarm the brass trip-chimes before advancing.',
      hotspots: [
        {
          id: 'hs-s3-war-table',
          label: 'Decipher the Saboteur’s Campus Seismic Map',
          description:
            'Read the wax-pinned annotations plotting pest releases beneath Tireless Auditorium and seismic channels running beneath the northern river bluffs.',
          skill: 'arcana',
          dc: 17,
          timeMinutes: 10,
          setFlagOnSuccess: 's3_warroom_plans_read',
          outcomes: {
            criticalSuccess:
              'A chilling realization hits you: Maren’s earth-shaping calculations were altered by an outside hand! Someone added a second resonance node in green ink—meaning Maren’s tunnel-shaping tremors aren’t merely rattling campus floors; they are shaking the northern river bluffs and driving starving highland predators straight toward Welcome Walk! This proof could shatter Maren’s illusions if you confront them.',
            success:
              'You confirm the saboteur used resonant stone-shaping chants to herd burrowing insects under Tireless Auditorium—and their seismic channeling is dangerously destabilizing the river bluffs beyond campus.',
            failure:
              'Dense architectural shorthand obscures most of the notes, though a bold red arrow clearly marks the southeastern limestone sanctum.',
          },
        },
        {
          id: 'hs-s3-war-chimes',
          label: 'Silence the Brass Alarm Snare-Chimes',
          description:
            'Carefully unhook copper wires strung across the south archway so you do not alert the entire tunnel.',
          skill: 'thievery',
          dc: 17,
          timeMinutes: 10,
          checkAction: 'disable-a-device',
          setFlagOnSuccess: 's3_alarm_silenced',
          outcomes: {
            success:
              'You slip each copper wire free without a single metallic ring, robbing the Basalt Shade of early warning.',
            failure:
              'A dull clink echoes down the clay passage—heavy wings beat angrily in the crossroads just ahead!',
          },
        },
      ],
      optionalPuzzle: S3_BEETLE_CIPHER_PUZZLE,
      returnNodeId: 's3-caverns-hub',
      nextNodeId: 's3-warroom-combat',
      nextLabel: 'Push Through the Central Clay Crossroads',
    },

    's3-warroom-combat': {
      id: 's3-warroom-combat',
      type: 'combat',
      title: 'The Gremlin War Council',
      location: 'Under-Library Caverns · Central Galleries',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernWarRoom),
      victoryFlag: 's3_warroom_cleared',
      victoryNarration:
        'The council breaks up in screeching and overturned chairs. A tiny gremlin clerk named Binji crawls out from under the table with their paws up. "I only draw the maps! The boss sleeps past the big bend, behind the good door. Can I go now? Can I go somewhere with fewer bees?" You send Binji up the stairs with a note for Tunde.',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-caverns-hub',
    },

    's3-rescue-pens': {
      id: 's3-rescue-pens',
      type: 'exploration',
      title: 'Freeing Bracken & the Campus Scouts',
      location: 'Under-Library Caverns · Southwest Storage Alcove',
      backdropUrl: SUNBOUGH_MAPS.infestedCaverns.url,
      restAvailability: 'short_only',
      narration:
        'Behind a stacked timber barricade in the southwest clay alcove, a leafy, bright-eyed courier leshy named Bracken and two ruffled Sunbough messenger owls huddle inside latched reed hampers—with fresh water bowls and dried berries thoughtfully placed inside each basket! As your lantern beam crosses the bars, Bracken perks up and whispers frantically: "Psst! Masked initiates! Over here—before the beast-driver walks back past!"',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Talk with Bracken, unlock the reed hamper latch, or calm the startled messenger owls.',
      hotspots: [
        {
          id: 'hs-s3-tend-bracken',
          label: 'Splint Bracken’s Broken Stem',
          description: 'Bracken fell a long way before the earth-mage found them. The splint somebody tied on is kind but clumsy.',
          skill: 'medicine',
          dc: 20,
          timeMinutes: 10,
          setFlagOnSuccess: 's3_bracken_healed',
          lootFound: {
            name: 'Healing Potion (Lesser)',
            gpValue: 12,
            description: 'Bracken had been saving it for somebody who needed it more.',
            equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD',
          },
          outcomes: {
            criticalSuccess: 'You set the stem so cleanly that Bracken tries a little dance.',
            success: 'You set the stem straight, and Bracken lets out a long, leafy sigh.',
            failure: 'You do what you can. It will need a proper healer upstairs.',
          },
        },
        {
          id: 'hs-s3-unlock-leshy',
          label: 'Pick or Pry Open the Brass Hamper Latch',
          description:
            'Pop the heavy brass padlock without rattling the surrounding clay supports.',
          skill: 'thievery',
          dc: 16,
          timeMinutes: 10,
          checkAction: 'pick-a-lock',
          setFlagOnSuccess: 's3_allies_rallied',
          lootFound: {
            name: 'Leshy’s Sun-Dew Healing Poultice',
            gpValue: 15,
            description: 'Fresh botanical balm pressed gratefully into your hands by Bracken the courier leshy.',
          },
          outcomes: {
            criticalSuccess:
              'The latch clicks open without a whisper! Bracken leaps out, presses a glowing sun-dew poultice into your palm, and darts silently toward the library hatch to alert Lore-Keeper Tunde and your Spire Dormitory peers.',
            success:
              'You swing the hamper open and guide Bracken safely back toward the cellar stairs so they can warn the surface faculty.',
            failure:
              'You pry the stubborn clasp open with a sharp snap—Bracken still slips safely toward the stairs with heartfelt thanks.',
          },
        },
        {
          id: 'hs-s3-calm-owls',
          label: 'Soothe the Startled Messenger Owls',
          description:
            'Speak softly and offer dried seed so the owls fly straight back to the Verdant Canopy rookery.',
          skill: 'nature',
          dc: 15,
          timeMinutes: 10,
          setFlagOnSuccess: 's3_owls_freed',
          outcomes: {
            success:
              'Both owls ruffle their feathers calmly, hop onto your gloved forearms, and glide swiftly up the ventilation shaft toward daylight.',
            failure:
              'With a flurry of indignant hoots, the owls flap clumsily toward the cellar stairs—shaken, but completely unharmed.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.infestedCaverns.url,
        aspectRatio: '24 / 32',
        startXPct: 24,
        startYPct: 72,
        ambientHint: 'Soft owl hoots and whispering leaves rise from the reed hampers tucked behind stacked crates.',
        markers: [
          {
            id: 'mk-s3-bracken',
            label: 'Whisper with Bracken the Courier Leshy',
            subtitle: 'Hear What Bracken Overheard in the Dark',
            kind: 'conversation',
            xPct: 22,
            yPct: 76,
            npcName: 'Bracken',
            npcRole: 'Campus Courier Leshy · Verdant Canopy',
            inlineDialogue: {
              greeting:
                'Bracken pokes two sprouting fern-ears through the woven reed slats. "Thank the canopy! I stumbled down the cellar chasing a loose scroll two nights back. Listen closely—the earth-mage who locked me in didn’t hurt me at all; even brought me berries and clear spring water! Wait until you hear who visited them last night..."',
              options: [
                {
                  id: 'inl-bracken-visitor',
                  label: 'Ask Bracken who visited the earth-mage down in these tunnels last night.',
                  stayOnTurn: true,
                  setsFlag: 's3_bracken_overheard_patron',
                  noticesSeedId: 'seed-serpent-seal',
                  outcomes: {
                    success:
                      'Bracken’s leaves quiver with urgency. "A slick canal-ward courier wearing an emerald serpent-knot lapel pin! They handed the earth-mage a sealed letter and paid silver for *bigger* tremors during the diplomatic visit on Welcome Walk. The earth-mage actually argued—said they only wanted to embarrass the Council, not hurt envoys—and the courier just laughed and slipped back out toward the river!"',
                  },
                },
                {
                  id: 'inl-bracken-maren',
                  label: 'Ask what the earth-mage looks like and how they behave when nobody is watching.',
                  stayOnTurn: true,
                  setsFlag: 's3_bracken_saw_masks',
                  outcomes: {
                    success:
                      '"A weathered dwarf in dust-grey robes with chalk on every knuckle," Bracken murmurs softly. "When they think nobody is listening, they sit by their carved stone door trying to mend a broken cedar spirit mask with clay... and it keeps crumbling apart in their hands."',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s3-hamper',
            label: 'Padlocked Reed Hamper',
            kind: 'skill_check',
            xPct: 26,
            yPct: 79,
            hotspotId: 'hs-s3-unlock-leshy',
          },
          {
            id: 'mk-s3-owls',
            label: 'Messenger Owl Perches',
            kind: 'skill_check',
            xPct: 18,
            yPct: 78,
            hotspotId: 'hs-s3-calm-owls',
          },
        ],
      },
      returnNodeId: 's3-caverns-hub',
      nextNodeId: 's3-beastmaster-combat',
      nextLabel: 'Turn to Face the Beast-Driver',
    },

    's3-sanctum-parley': {
      id: 's3-sanctum-parley',
      type: 'conversation',
      title: 'Face-to-Face with the Basalt Shade',
      location: 'Under-Library Caverns · Furnished Limestone Sanctum',
      backdropUrl: SUNBOUGH_MAPS.infestedCaverns.url,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Catch your breath and mend wounds just outside the limestone doorway before confronting Maren Stonevein.',
      introNarration:
        'Beyond a smooth archway carved as seamlessly as poured wax opens a surprisingly poignant underground sanctuary: tidy limestone shelves stacked with twenty years of salvaged lecture notes, a desk strewn with survey maps, and a row of half-finished stone spirit masks watching silently from wall niches. Beside a roaring clay brazier stands a weathered dwarven earth-mage in dust-pale robes, one gnarled hand resting atop an amber-runed staff while two jinkin lookouts peer out from behind the shelves.\n\nThey look up as your lantern light spills across the floor—and freeze for a heartbeat at the sight of the fresh spirit masks tied at your belts. "So," the Basalt Shade says in a dry, gravelly voice like grinding millstones. "The Council finally stopped pretending nothing is wrong beneath its precious mosaic halls—and sent first-years in shiny new masks to sweep away an old mistake."',
      startTurnId: 'turn-maren-debate',
      returnNodeId: 's3-caverns-hub',
      nextNodeId: 's3-boss-sanctum-combat',
      turns: {
        'turn-maren-debate': {
          id: 'turn-maren-debate',
          speakerName: 'Maren Stonevein (The Basalt Shade)',
          speakerRole: 'Estranged Earth-Shaper · Former Sunbough Initiate',
          text: '"Twenty years I’ve listened to your footsteps echo overhead while the five Houses congratulated themselves on their grand wisdom—and not one archivist noticed the very bedrock beneath their island was hollow! Go on, little initiates. Tell me why I shouldn’t seal this tunnel behind you right now."',
          isTopicHub: true,
          hubPrompt: 'Use the clues you uncovered across Book 1 to reach Maren Stonevein, read their resolve, or force the reckoning.',
          options: [
            {
              id: 'opt-maren-true-name',
              label: '[History Clue] Speak their name—Maren Stonevein—and ask why they still keep unfinished spirit masks along these walls.',
              tone: 'Empathetic',
              requiresFlag: 's3_suspect_history_known',
              skill: 'diplomacy',
              dc: 17,
              stayOnTurn: true,
              setsFlag: 's3_maren_shaken',
              outcomes: {
                criticalSuccess:
                  'Maren flinches as if struck by lightning, their staff dropping an inch toward the flagstones. "Nobody has spoken that name aloud in twenty years..." Their eyes dart briefly to the cracked cedar-and-clay masks lining the niche, and the jinkins in the corners glance at each other. "They told me solitude was a flaw! That a mage who stands alone can never wear a Sunbough mask... I only wanted to prove they needed *my* strength."',
                success:
                  'Maren’s jaw tightens, a sudden crack showing in their stony composure. "So Tunde Osei still remembers my name after all. Twenty years in the dark, and they only speak it when their floor starts cracking."',
                failure:
                  'Maren scoffs bitterly, slamming the butt of their staff against the limestone. "Keep my old name out of your mouths! That apprentice died the day the Council took their mask away."',
              },
            },
            {
              id: 'opt-maren-ndali-grief',
              label: '[Ch. 2 Vision] Tell Maren that a Chroniclers’ Hearth augur upstairs sensed twenty years of lonely grief here—not hatred.',
              tone: 'Gentle',
              requiresFlag: 's2_ndali_vision_heard',
              skill: 'religion',
              dc: 16,
              stayOnTurn: true,
              setsFlag: 's3_maren_shaken',
              outcomes: {
                criticalSuccess:
                  'The amber light along Maren’s staff dims to a trembling ember. For a long, silent heartbeat, the dread Basalt Shade looks simply like a tired elder who missed the sunlit island above. "Grief..." Maren whispers hoarsely. "Tell your augur she listens better than half the faculty ever did."',
                success:
                  'Maren’s gaze drops to the scarred clay floor, their grip easing slightly on the staff. "Don’t mistake loneliness for weakness, initiate... though I suppose you’re not entirely wrong."',
                failure:
                  'Maren shakes their head sharply. "Spare me student mysticism—grief doesn’t carve fifteen chambers out of solid riverbed limestone."',
              },
            },
            {
              id: 'opt-maren-expose-tremors',
              label: '[War Room Clue] Hold up their seismic map—expose the green-ink alterations driving predators straight toward Welcome Walk!',
              tone: 'Urgent',
              requiresFlag: 's3_warroom_plans_read',
              skill: 'arcana',
              dc: 17,
              stayOnTurn: true,
              setsFlag: 's3_benefactor_exposed',
              noticesSeedId: 'seed-serpent-seal',
              outcomes: {
                criticalSuccess:
                  'Maren snatches the survey chart, eyes scanning the green-ink resonance nodes—and goes pale beneath their limestone dust! "No... NO! Those bastards from the canal ward swore those extra nodes only dampened the auditorium floor! If that harmonic carries out to the northern river bluffs, every starving predator on the cliffs will bolt straight across the island bridge!"',
                success:
                  'Maren stares grimly at the altered resonance marks, their brow furrowing in genuine alarm. "That isn’t my hand... my canal-ward benefactor tampered with my seismic lattice! I never meant to endanger innocent visitors on Welcome Walk!"',
                failure:
                  'Maren waves the chart aside tensely. "My stonework is flawless—don’t lecture an earth-shaper about stress lines!"',
              },
            },
            {
              id: 'opt-maren-expose-patron',
              label: '[Bracken’s Clue] Confront Maren about the canal-ward courier with the emerald serpent-knot seal using them as a distraction.',
              tone: 'Sharp',
              requiresFlag: 's3_bracken_overheard_patron',
              skill: 'diplomacy',
              dc: 17,
              stayOnTurn: true,
              setsFlag: 's3_benefactor_exposed',
              noticesSeedId: 'seed-serpent-seal',
              outcomes: {
                criticalSuccess:
                  'Maren’s eyes widen in stunned fury—not at you, but at the half-burned letter sitting on their desk! "That little fern-eared spy heard everything?! They told me they only wanted to expose the Council’s complacency so reformers could take charge! Wait... if they pushed for bigger tremors during the envoys’ visit, I wasn’t proving my mastery—I was their diversion!"',
                success:
                  'Maren glances sharply at the half-burned emerald-sealed letter on their desk, bitterness turning to cold suspicion. "You know about the serpent-knot courier... Perhaps I was a fool to trust canal-ward coin."',
                failure:
                  'Maren snaps defensively: "Who funds my chalk and oil is my own business—at least they respected my craft!"',
              },
            },
            {
              id: 'opt-maren-sense-motive',
              label: '[Sense Motive] Watch Maren’s stance and notice they left the spring water pure and fed Bracken fresh berries.',
              topicTag: 'Sense Motive',
              dc: 17,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's3_maren_regret_seen',
              outcomes: {
                criticalSuccess:
                  'Everything snaps into crystal focus: Maren never poisoned the water, never harmed Bracken, and still keeps their broken cedar mask on the desk. If you both reach their wounded pride AND expose how their canal-ward patron played them, they might actually surrender without lethal combat!',
                success:
                  'Beneath the theatrical wrath, Maren has been careful to avoid killing anyone—they want to be heard, and they’re visibly uneasy about how far things have escalated.',
                failure:
                  'The amber glow of their staff and the two hissing jinkin lookouts make them look completely ready to bring the ceiling down on your heads.',
                criticalFailure:
                  'You’re certain Maren is stalling to drop a ceiling boulder directly onto your cohort.',
              },
            },
            {
              id: 'opt-maren-allies-warned',
              label: '[Scouts Freed] Tell Maren that Bracken escaped, the drain pipes are sealed, and faculty are already waiting upstairs.',
              tone: 'Firm',
              requiresFlag: 's3_allies_rallied',
              skill: 'intimidation',
              dc: 17,
              stayOnTurn: true,
              setsFlag: 's3_maren_cornered',
              outcomes: {
                success:
                  'Maren exhales sharply as a jinkin titters in the corner. "Quick work for first-years... No wonder Tunde Osei sent you down here."',
                failure:
                  'Maren raises their chin stubbornly. "Then let them wait—this stone still answers to me!"',
              },
            },
            {
              id: 'opt-maren-to-reckoning',
              label: 'Bring the confrontation to its decisive moment.',
              nextTurnId: 'turn-maren-reckoning',
              outcomes: {
                success:
                  'A deep rumble vibrates through the limestone floor beneath your boots—the cavern air grows electric as Maren Stonevein decides whether to lower their staff or unleash the earth itself.',
              },
            },
          ],
        },

        'turn-maren-reckoning': {
          id: 'turn-maren-reckoning',
          speakerName: 'Maren Stonevein (The Basalt Shade)',
          speakerRole: 'At the Crossroads of Bitterness and Atonement',
          text: 'Dust trickles from the vaulted limestone ceiling as a distant tremor rolls through the bedrock. Maren’s knuckles are white around their runed staff, eyes locked onto your cohort’s spirit masks. "Speak your final word, initiates of the Sunbough Collegium—how does this end?"',
          options: [
            {
              id: 'opt-maren-peaceful-surrender',
              label: '[Breakthrough] Ask Maren to lay down their staff, hand over the emerald-seal letter, and help save the island they never stopped loving.',
              tone: 'Redemptive',
              requiresAllFlags: ['s3_maren_shaken', 's3_benefactor_exposed'],
              skill: 'diplomacy',
              dc: 18,
              concludesConversation: true,
              setsFlag: 's3_maren_surrendered',
              noticesSeedId: 'seed-serpent-seal',
              choice: {
                id: 's3_maren_approach',
                value: 'atonement',
                summary: 'Reached past twenty years of bitterness and convinced Maren Stonevein to surrender peacefully.',
                traits: ['merciful', 'persuasive'],
                note: '{pc} ended the Basalt Shade’s twenty-year exile through empathy and sharp detective work.',
                dmHook: 'Maren cooperates with the Council of Five Houses in Book 2 to decode the emerald serpent-knot plot.',
              },
              outcomes: {
                criticalSuccess:
                  'Silence stretches for three heartbeats—then Maren Stonevein slowly lets the amber glow die from their staff and bows their head. With a gesture, the two jinkin lookouts slink off into the dark. "Twenty years..." Maren whispers, handing you the half-burned letter bearing an emerald serpent-knot wax seal. "Take this to Tunde Osei. I’ll walk up to the Council myself—WAIT!" A piercing brass warning horn blasts down the stairwell! "The aftershock! The northern bluffs—RUN TO WELCOME WALK!"',
                success:
                  'Maren’s shoulders slump in sudden, exhausted surrender. They lower the runed staff, wave the two jinkin lookouts away, and press the half-burned emerald serpent-knot letter into your hands. "You’re right... I let bitterness make me a pawn. I’ll answer to the Council—but RUN! Hear that brass horn?! Something just hit Welcome Walk!"',
                failure:
                  'Maren’s grief twists one last time into stubborn pride—"Too late for gentle sermons, initiates! Let the stone judge us!"—and the jinkins dart out of the corners!',
              },
            },
            {
              id: 'opt-maren-offer-mercy-fight',
              label: '"We don’t hate you, Maren—but we won’t let another scholar or envoy get hurt. Stand down or we subdue you!"',
              tone: 'Principled',
              concludesConversation: true,
              choice: {
                id: 's3_maren_approach',
                value: 'judgment',
                summary: 'Offered Maren Stonevein one final chance to yield before defending the Collegium in battle.',
                traits: ['principled', 'brave'],
              },
              outcomes: {
                success:
                  'Maren raises their runed staff with a bitter laugh as amber sparks flare across the stone floor: "Then show me whether this generation’s masks are carved from oak or paper!" The jinkins dart out of the corners!',
              },
            },
            {
              id: 'opt-maren-defiance',
              label: '"Twenty years of hiding in the dark ends right here—Sunbough stands together!"',
              tone: 'Fierce',
              concludesConversation: true,
              choice: {
                id: 's3_maren_approach',
                value: 'defiance',
                summary: 'Met Maren Stonevein’s bitter challenge head-on in the name of the Sunbough Collegium.',
                traits: ['bold', 'fierce'],
              },
              outcomes: {
                success:
                  'Maren’s eyes flash amber as stone shards lift off the floor around their robes! "Together, then—let’s see if your precious fellowship survives the weight of the earth!"',
              },
            },
          ],
        },
      },
    },

    's3-boss-sanctum-combat': {
      id: 's3-boss-sanctum-combat',
      type: 'combat',
      title: 'Sanctum of the Basalt Shade',
      location: 'Under-Library Caverns · Furnished Limestone Sanctum',
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Catch your breath and mend wounds just outside the limestone doorway before confronting Maren Stonevein.',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.cavernSanctum),
      victoryFlag: 's3_basalt_shade_defeated',
      noticesSeedOnVictoryId: 'seed-serpent-seal',
      victoryNarration:
        'As the last jinkin bolts into the tunnels and Maren Stonevein drops their runed staff in exhausted defeat, you secure their desk correspondence—including a half-burned letter bearing an emerald serpent-knot wax seal from Kafira’s canal wards. "They lied to me..." Maren mutters grimly as you bind their wrists. Suddenly, a deep brass warning horn echoes down from the island above! One final earth-tremor triggered during the clash has startled a flight of starving griffons off the northern river bluffs—and they are diving straight toward visiting diplomats on Welcome Walk!',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-surface-alarm',
    },

    's3-surface-alarm': {
      id: 's3-surface-alarm',
      type: 'exploration',
      title: 'Warning Horn Across Welcome Walk',
      location: 'Sunbough Island · West Bridge to Welcome Walk',
      backdropUrl: SUNBOUGH_MAPS.welcomeWalk.url,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Faculty healers and Silken-Dawn Nyala meet you at the library hatch with quick poultices while the alarm horn rings across the canal.',
      narration:
        'Bursting up the Tree-Stump Library ladder into dazzling afternoon sun, you hear piercing avian screeches tear across the sky! Three massive, gaunt griffons wheel above the stepped mosaic promenade of Welcome Walk as visiting Kafira municipal envoys scatter behind the twin rows of carved stone pillars. Lore-Keeper Tunde Osei, Amara Kofi, Torin Skyflame, and your Spire Dormitory classmates sprint straight to your flanks across the sunlit bridge.',
      allowExplorationActivityPick: false,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Coordinate with faculty and peers, shelter the visiting diplomats, or read the griffons’ flight before they stoop.',
      hotspots: [
        {
          id: 'hs-s3-rally-defenders',
          label: 'Coordinate Defensive Positions Between the Carved Pillars',
          description:
            'Call out flanking lanes and shelter points for the visiting Kafira diplomats alongside Lore-Keeper Tunde Osei.',
          skill: 'diplomacy',
          dc: 16,
          timeMinutes: 5,
          setFlagOnSuccess: 's3_diplomats_sheltered',
          outcomes: {
            criticalSuccess:
              'Every diplomat ducks cleanly behind the corner plinths while faculty wards shimmer around the canal bridge—giving your cohort a clean, unobstructed battle line across Welcome Walk!',
            success:
              'Your crisp commands steady the panicked crowd and give the faculty defenders time to form a protective shield wall.',
            failure:
              'Screeches drown out half your shout, though Lore-Keeper Tunde still waves the envoys safely behind the western pillars.',
          },
        },
        {
          id: 'hs-s3-study-griffons',
          label: 'Read the Diving Griffons’ Flight Pattern',
          description:
            'Gauge why these normally proud highland beasts are swooping straight into a crowded island plaza.',
          skill: 'nature',
          dc: 16,
          timeMinutes: 5,
          setFlagOnSuccess: 's3_griffons_read',
          outcomes: {
            criticalSuccess:
              'Their ribs show beneath ruffled golden feathers—starvation and the seismic bluff tremor panicked them off their roosts! Focus one stooping beast at a time and use the carved pillars to break their dive lanes.',
            success:
              'Their ribs show beneath ruffled feathers—starvation and the subterranean tremor drove them off their roosts. Crisp nonlethal force or steady strikes will break their nerve.',
            failure:
              'They dive too swiftly against the afternoon glare to read much beyond razor-sharp talons and fierce hunger.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.welcomeWalk.url,
        aspectRatio: '21 / 14',
        startXPct: 14,
        startYPct: 50,
        ambientHint: 'Shadows of huge wings sweep across the sunlit mosaic tiles of Welcome Walk as bells toll across the canal.',
        markers: [
          {
            id: 'mk-walk-peers',
            label: 'Rally with Tunde & Your Spire Peers',
            subtitle: 'One Last Battle Cry Together',
            kind: 'conversation',
            xPct: 26,
            yPct: 50,
            npcId: 'mentor-tunde-osei',
            npcName: 'Lore-Keeper Tunde Osei & Spire Dormitory Peers',
            npcRole: 'Faculty & Classmates on Welcome Walk',
            inlineDialogue: {
              greeting:
                'Amara Kofi vaults onto a low wall with lightning crackling around her knuckles, Kess clutches her staff while Pebble squawks furiously at the sky, and Lore-Keeper Tunde raises his carved staff beside you: "Nobody holds this alone. Amara, Torin, Kess, with me, and all of us with *them*! Show Kafira what masked scholars of the Sunbough Collegium are made of!"',
              options: [
                {
                  id: 'inl-walk-rally-cry',
                  label: 'Call out to your Spire Dormitory friends and charge together onto the sunburst plaza!',
                  stayOnTurn: true,
                  setsFlag: 's3_peers_rallied_walk',
                  choice: {
                    id: 's3_welcome_walk_cry',
                    value: 'together',
                    summary: 'Rallied faculty and Spire Dormitory peers side by side on Welcome Walk.',
                    traits: ['inspiring', 'loyal'],
                  },
                  outcomes: {
                    success:
                      'Torin Skyflame lets out a dwarven war-whoop, Zahir flicks a dazzling spark flare skyward to pull the lead griffon’s gaze off the envoys, and Silken-Dawn Nyala weaves emerald silk shields over the western bridge! "SUNBOUGH STANDS!" echoes across both banks of the river!',
                  },
                },
                {
                  id: 'inl-walk-maren-note',
                  requiresFlag: 's3_maren_surrendered',
                  label: 'Quickly press Maren’s emerald serpent-knot letter into Tunde’s palm before the griffons land.',
                  stayOnTurn: true,
                  setsFlag: 's3_letter_handed_tunde',
                  outcomes: {
                    success:
                      'Tunde’s eyes widen in awe as he tucks the letter securely into his sash. "You brought Maren back alive AND uncovered their patron?! Hold the plaza—the Council will hear every word of this tonight!"',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-walk-pillars',
            label: 'Shelter the Diplomats',
            kind: 'skill_check',
            xPct: 48,
            yPct: 36,
            hotspotId: 'hs-s3-rally-defenders',
          },
          {
            id: 'mk-walk-sky',
            label: 'Read the Griffons’ Dive',
            kind: 'skill_check',
            xPct: 68,
            yPct: 50,
            hotspotId: 'hs-s3-study-griffons',
          },
          {
            id: 'mk-walk-fight',
            label: 'Defend Welcome Walk!',
            kind: 'exit',
            xPct: 82,
            yPct: 50,
            targetNodeId: 's3-welcome-walk-combat',
          },
        ],
      },
      nextNodeId: 's3-welcome-walk-combat',
      nextLabel: 'Defend Welcome Walk Against the Diving Griffons',
    },

    's3-welcome-walk-combat': {
      id: 's3-welcome-walk-combat',
      type: 'combat',
      title: 'Welcome Walk Griffon Defense',
      location: 'The Sunbough Collegium · Welcome Walk Plaza',
      restAvailability: 'none',
      restReason: 'The griffons are diving onto the plaza right now!',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.welcomeGriffons),
      victoryFlag: 's3_welcome_walk_saved',
      noticesSeedOnVictoryId: 'seed-attendant-charter',
      victoryNarration:
        'With a final triumphant volley beside the twin carved pillars, the third gaunt griffon breaks off its dive and flaps heavily back toward the northern hills as faculty healers tend gently to the subdued beasts and shaken diplomats. Cheers erupt along both banks of the river canal—Spire Dormitory classmates rush onto the mosaic to lift your cohort in triumph while visiting Kafira envoys applaud in open admiration!\n\nThat evening, beneath glowing emerald-and-marigold banners stretching across Welcome Walk, the Council of Five Houses formally elevates your cohort from initiates to full Attendants of the Sunbough Collegium.',
      allowPostCombatRecovery: true,
      nextNodeId: 's3-debrief',
    },

    's3-debrief': {
      id: 's3-debrief',
      type: 'debrief',
      title: 'Book 1 Complete · Attendants of the Sunbough Collegium',
      location: 'Welcome Walk Plaza · Attendant Promotion Ceremony',
      baseSummary:
        'You have completed Book 1 of Canopy of a Thousand Voices! From your opening interview under the banyan arcade and Storage Barn parley to the Starday construct bouts, Spirit-Mask Carving Night with all nine Spire Dormitory peers, the confrontation with Maren Stonevein beneath the Tree-Stump Library, and the heroic defense of Welcome Walk, your cohort has earned full Attendant rank and Level 4 standing. Return to the Sunbough Campus Hub to advance your Branch levels, log your Spirit Masks, and prepare for civic missions across Kafira in Book 2.',
      xpAward: 560,
      setsFlag: 'sunbough_caverns_cleared',
      goldAwardPerPc: 35,
      reputationAward: 8,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Coming in Book 2 (Spoken on the Song Wind · Levels 4–7): Step beyond the island bridges as full Attendants serving Kafira’s canal wards—and trace the emerald serpent-knot conspiracy uncovered beneath the Sunbough Collegium.',
    },
  },
};
