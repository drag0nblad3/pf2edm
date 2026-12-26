import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK1_ENCOUNTER_MAP } from './encounters';
import { SUNBOUGH_MAPS } from './maps';

/**
 * Book 1, Chapter 1: Orientation & Branch Perquisites (Levels 1–2).
 * Story-rich orientation week featuring multi-turn faculty admission interviews,
 * clue-reactive gremlin parley in the Storage Barn, interactive Kafira market
 * encounters, and multi-choice Spire Dormitory vignettes with canonical peers.
 */
export const SUNBOUGH_SESSION_1_ORIENTATION: SessionModule = {
  id: 'sunbough-s1-orientation',
  schemaVersion: 2,
  sessionNumber: 1,
  title: 'Orientation & Branch Perquisites',
  subtitle: 'Book 1, Chapter 1 · First Week at the Sunbough Collegium',
  golarionRegion: 'The Sunbough Collegium · Kafira',
  levelRange: { min: 1, max: 2 },
  advancementXp: 1000,
  downtimeDays: 14,
  ventureCaptain: 'Lore-Keeper Tunde Osei',
  summary:
    'Arrive on the river-ringed campus of the Sunbough Collegium, complete a multi-stage admission interview with Lore-Keeper Tunde Osei, settle into Spire Dormitory alongside your fellow first-year initiates, resolve five House perquisites through wits, negotiation, or steel, and defend the Introduction Ceremony on the Keyhole Mosaic Dais.',
  continuityNotes:
    'Completing Chapter 1 establishes the cohort’s scholarly calling, Spire Dormitory friendships, and House Perquisite standing, while seeding early clues about red-clay subterranean tunnels and the mysterious "stone-walker" driving pests upward onto the island.',
  foreshadowingSeeds: [
    {
      id: 'seed-subterranean-chime',
      title: 'Brass Subterranean Snare-Chime',
      hintText:
        'A strangely worked dwarven-style brass token dropped by the sabotaging gremlins bears tunnel hash-marks matching old campus foundation drafts—and rumors of a "quiet stone-walker" beneath the roots.',
      originSession: 1,
      status: 'seeded',
      triggerFlag: 's1_ceremony_saved',
    },
    {
      id: 'seed-bathhouse-drains',
      title: 'Rusted Bathhouse Drain Grates',
      hintText:
        'Unusual claw marks and wet red-clay mud smear the iron drain bars beneath Spire Dormitory’s eastern bathhouse, as though burrowing creatures were driven up from below.',
      originSession: 1,
      status: 'seeded',
      triggerFlag: 's1_dorm_bath_inspected',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s1-skrik-warning',
      question:
        'Skrik-Tooth claimed a "quiet stone-walker who talks to beetles" drove the gremlins up from below the island. Before your first week is even over, how does knowing a hidden threat lurks beneath your new home change how your cohort watches out for campus?',
      requiresFlag: 's1_skrik_confession',
      priority: 15,
      dmNote: 'Pays off interrogating the pugwampis during the Storage Barn parley.',
    },
    {
      id: 'refl-s1-peaceful-barn',
      question:
        'Your cohort coaxed the pugwampis out of the Storage Barn without spilling blood. What does choosing clever parley over quick violence say about the kind of Sunbough scholars you intend to become?',
      requiresFlag: 's1_barn_peaceful',
      priority: 12,
      dmNote: 'Pays off compassionate problem-solving in Book 1–2 House reputation.',
    },
    {
      id: 'refl-s1-faculty-worry',
      question:
        'You caught the quiet strain behind Lore-Keeper Tunde Osei’s warm smile during your admission interview. Now that gremlins actually crashed the Introduction Ceremony, what do you suspect the faculty haven’t told first-year initiates yet?',
      requiresFlag: 's1_faculty_warning_known',
      priority: 9,
      dmNote: 'Rewards perceptive roleplay during the opening interview.',
    },
    {
      id: 'refl-s1-ceremony-default',
      question:
        'Standing on the sunburst mosaic after your first week—keys in hand and classmates cheering beside you—which of the five scholarly Houses already feels most like home, and which dormmate surprised you most?',
      priority: 5,
      dmNote: 'Anchors primary and secondary branch selection in the Academia Ledger.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's1-barn-parley',
      defaultTargetId: 's1-storage-barn-combat',
      targetNodeId: 's1-campus-hub',
      requiresFlag: 's1_barn_peaceful',
      label: 'Escort the Chattering Gremlins Off Campus Without Combat',
      xpReward: 120,
    },
  ],
  startNodeId: 's1-interview',
  authoredBy: 'builtin',
  createdAt: '2026-12-22T00:00:00.000Z',
  nodes: {
    's1-interview': {
      id: 's1-interview',
      type: 'conversation',
      title: 'Admission Interview Under the Banyan Arcade',
      location: 'Sunbough Collegium · Welcome Arch',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      npcId: 'mentor-tunde-osei',
      restAvailability: 'full',
      restReason: 'Arrival morning on campus; full daily preparations are complete.',
      introNarration:
        'Warm river mist lifts off the turquoise ring-canal surrounding the Sunbough Collegium as bells chime from the central white dome. Beneath a cool arcade of braided banyan roots, Lore-Keeper Tunde Osei waits with a cedar writing board, four cups of sweet hibiscus tea, and an easy, observant smile. His indigo robe is stitched at the cuffs with marigold embroidery representing all five scholarly Houses.\n\n"Take a breath and let the river breeze cool your shoulders," Tunde says warmly, gesturing toward a semicircular stone bench. "Eight millennia of scholars crossed that same bridge before you—some terrified, some boastful, all changed by the work ahead. Before I hand over your keys to Spire Dormitory, I’d like to hear your voices."',
      startTurnId: 'turn-greeting',
      returnNodeId: 's1-campus-hub',
      nextNodeId: 's1-aptitude-trials',
      turns: {
        'turn-greeting': {
          id: 'turn-greeting',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Primary Faculty Mentor & Archivist',
          text: '"Every initiate arrives carrying a different spark—and every spark shapes the kind of magic our island grows. Tell me candidly: what drew your cohort across the water to ask for a seat at the Sunbough Collegium?"',
          options: [
            {
              id: 'opt-answer-magic',
              label: '"We came to weave traditions together—arcane rigor and primal wonder side by side."',
              tone: 'Curious',
              skill: 'arcana',
              dc: 14,
              setsFlag: 's1_interview_weavers',
              nextTurnId: 'turn-house-counsel',
              choice: {
                id: 's1_calling',
                value: 'weavers',
                summary: 'Pledged to bridge arcane discipline and primal craft during Tunde Osei’s admission interview.',
                traits: ['curious', 'scholarly'],
                note: '{pc} spoke of weaving arcane theory with living primal magic during orientation.',
                dmHook: 'Instructor Koride and Cascade Weavers faculty recall this pledge in Chapter 2.',
              },
              outcomes: {
                criticalSuccess:
                  'Tunde’s eyes brighten with genuine delight. "Ha! The Cascade Weavers will argue over who sponsors you first—and Monsoon Scribes will smile to hear primal craft named an equal partner. Take this brass chalk-holder; its nib writes cleanly even in a river squall."',
                success:
                  'Tunde nods slowly and draws a crisp star beside your cohort’s names. "You understand our founder’s core truth already: rigid walls between schools of magic make brittle scholars."',
                failure:
                  'Tunde chuckles gently over the rim of his teacup. "A bold thesis for day one! Keep that hunger when the first-year reading lists stack higher than your elbows."',
              },
            },
            {
              id: 'opt-answer-community',
              label: '"Magic means little unless it feeds, heals, and shelters ordinary people beyond these bridges."',
              tone: 'Compassionate',
              skill: 'diplomacy',
              dc: 14,
              setsFlag: 's1_interview_community',
              nextTurnId: 'turn-house-counsel',
              choice: {
                id: 's1_calling',
                value: 'community',
                summary: 'Emphasized civic service and compassion for Kafira’s people during orientation.',
                traits: ['compassionate', 'grounded'],
                note: '{pc} vowed to keep ordinary people at the heart of every spell learned at Sunbough.',
                dmHook: 'Verdant Canopy mentors and Kafira envoys in Chapter 3 echo this commitment.',
              },
              outcomes: {
                criticalSuccess:
                  'Tunde sets his clipboard down and lays a palm over his heart. "That is the oldest vow carved into Welcome Walk. Verdant Canopy emissaries and Sunstorm Wardens alike will remember those words long after your first term ends."',
                success:
                  'Tunde smiles warmly, his gaze softening. "Hold onto that conviction when the debates grow abstract. Kafira’s river-folk are the soil our island’s magic grows in."',
                failure:
                  'Tunde tilts his head with an encouraging grin. "Fine instincts—and easily said in the cool morning shade. Let’s see how gracefully you live them out during perquisite week."',
              },
            },
            {
              id: 'opt-answer-history',
              label: '"To uncover forgotten lore and preserve stories the riverlands cannot afford to lose."',
              tone: 'Reflective',
              skill: 'society',
              dc: 14,
              setsFlag: 's1_interview_chroniclers',
              nextTurnId: 'turn-house-counsel',
              choice: {
                id: 's1_calling',
                value: 'chroniclers',
                summary: 'Declared a devotion to preserving forgotten histories and living memory.',
                traits: ['observant', 'thoughtful'],
                note: '{pc} entered the Collegium to safeguard stories and buried truths.',
                dmHook: 'Chroniclers’ Hearth peers (Kweku and Ndali) warm rapidly to this ethos.',
              },
              outcomes: {
                criticalSuccess:
                  'Tunde’s eyebrows lift in admiration. "A Chroniclers’ Hearth answer if ever I heard one! The Tree-Stump Library holds root-vault scrolls older than most kingdoms—and some of them still wait for eyes patient enough to read them."',
                success:
                  'Tunde taps his cedar board appreciatively. "Memory is its own kind of ward. You’ll find kindred spirits in Chroniclers’ Hearth—and plenty of dusty margins waiting for fresh ink."',
                failure:
                  'Tunde offers a wry smile. "Just remember that living histories talk back! Listen to the market-folk and classmates as closely as you read old vellum."',
              },
            },
            {
              id: 'opt-answer-protector',
              label: '"To grow strong enough to stand between our neighbors and whatever shadows creep from the wilds."',
              tone: 'Resolute',
              skill: 'intimidation',
              dc: 14,
              setsFlag: 's1_interview_wardens',
              nextTurnId: 'turn-house-counsel',
              choice: {
                id: 's1_calling',
                value: 'wardens',
                summary: 'Spoke of discipline, courage, and defending the Collegium and riverlands.',
                traits: ['steadfast', 'bold'],
                note: '{pc} framed their studies around courage and active defense of others.',
                dmHook: 'Coach Mafika and Amara Kofi take immediate notice of this cohort.',
              },
              outcomes: {
                criticalSuccess:
                  'Tunde laughs brightly, clearly impressed by your steel. "Coach Mafika is going to love you on the Sparring Field! Just remember the Sunstorm Wardens’ second rule: true valor knows when a quiet word saves a life better than a lightning bolt."',
                success:
                  'Tunde inclines his head respectfully. "Courage without arrogance is rarer than gold. The Sunstorm Wardens will sharpen that resolve—and temper it with wisdom."',
                failure:
                  'Tunde folds his hands calmly. "Fierce spirit! Here on the island, though, you’ll learn that half our battles are won with patience, chalk, and listening before anyone draws steel."',
              },
            },
          ],
        },

        'turn-house-counsel': {
          id: 'turn-house-counsel',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Primary Faculty Mentor & Archivist',
          text: '"Good—very good. At the Sunbough Collegium you never belong to only one narrow lane. You will eventually swear to a primary House and a secondary House among our five branches: Cascade Weavers, Verdant Canopy, Monsoon Scribes, Sunstorm Wardens, and Chroniclers’ Hearth." As he finishes the sentence, his fingers briefly tap a folded red-wax note tucked beneath his sleeve, and a flicker of weary concern crosses his eyes before his warm smile returns.',
          isTopicHub: true,
          hubPrompt: 'Read Tunde’s demeanor, ask about the five Houses, or move on to your Spire Dormitory peers.',
          options: [
            {
              id: 'opt-sense-tunde-worry',
              label: '[Sense Motive] Watch Tunde’s glance at the folded wax note tucked under his cuff.',
              topicTag: 'Sense Motive',
              dc: 15,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's1_tunde_worry_noticed',
              outcomes: {
                criticalSuccess:
                  'Tunde isn’t merely tired from orientation paperwork—he is genuinely worried. Red-clay dust clings faintly to the wax seal on his hidden note, and his shoulder stiffens whenever he glances toward the Tree-Stump Library.',
                success:
                  'Beneath his serene mentor’s poise, Tunde is carrying an unspoken worry about something disrupting the campus grounds this week.',
                failure:
                  'He seems merely busy with the usual flurry of first-week schedules, dorm room assignments, and faculty memos.',
                criticalFailure:
                  'You suspect he is simply nervous that his hibiscus tea went lukewarm while waiting for your boat to dock.',
              },
            },
            {
              id: 'opt-ask-five-houses',
              label: 'Ask how the five scholarly Houses work together—and whether rivalries ever boil over.',
              topicTag: 'The Five Houses',
              stayOnTurn: true,
              setsFlag: 's1_houses_explained',
              outcomes: {
                success:
                  '"Rivalries? Friendly ones—mostly over who gets the best greenhouse plots or wins the Starday sparring ribbon!" Tunde laughs. "Cascade Weavers push magical imagination, Verdant Canopy builds bridges with Kafira, Monsoon Scribes adapt to storm and wilds, Sunstorm Wardens champion valor, and Chroniclers’ Hearth keeps eight thousand years of memory alive. Every student walks with two Houses so no virtue grows lopsided."',
              },
            },
            {
              id: 'opt-ask-hidden-note',
              label: 'Gently ask Tunde if something on campus is troubling the faculty before orientation even begins.',
              tone: 'Perceptive',
              requiresFlag: 's1_tunde_worry_noticed',
              skill: 'diplomacy',
              dc: 14,
              stayOnTurn: true,
              setsFlag: 's1_faculty_warning_known',
              outcomes: {
                criticalSuccess:
                  'Tunde exhales, looking both caught and quietly relieved. "Sharp eyes—you’ll make fine initiates indeed. Keep this between us so we don’t panic the first-years: groundskeepers have been finding strange beetles and pried drain grates near the older foundations all month. It’s probably nothing a brisk perquisite sweep won’t settle... probably. If you spot red-clay smears or brass trinkets anywhere indoors, bring them straight to me."',
                success:
                  'Tunde pauses, weighing your steadiness, then lowers his voice. "You noticed. We’ve had an unusual rash of pests creeping into storage rooms and bathhouses lately. Nothing dangerous to seasoned faculty, yet odd enough that I’d be grateful if your cohort kept its eyes open."',
                failure:
                  'Tunde tucks the note smoothly out of sight and pats your shoulder. "Nothing for new initiates to shoulder on their first morning—just stubborn maintenance ledgers and a few bold garden pests. Enjoy your welcome week first."',
              },
            },
            {
              id: 'opt-move-to-peers',
              label: 'Ask about Spire Dormitory and the classmates we’ll be living alongside.',
              nextTurnId: 'turn-peer-brief',
              outcomes: {
                success:
                  'Tunde’s expression brightens completely as he unrolls a tidy ink sketch of Spire Dormitory’s twin wings and mosaic lounge.',
              },
            },
          ],
        },

        'turn-peer-brief': {
          id: 'turn-peer-brief',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Primary Faculty Mentor & Archivist',
          text: '"Spire Dormitory houses nine remarkable peers from across the riverlands and beyond. You’ll meet Kess Bonewhisper—don’t startle her speckled hen Pebble—Amara Kofi, who already organized three study circles before breakfast, Zahir Slypaw, who naps through lectures yet somehow solves every equation, guarded Dario Cipher, and warm-hearted Silken-Dawn Nyala, who brings two giggling spider-kin toddlers to courtyard tea. How do you plan to carry yourselves among your new dormmates?"',
          options: [
            {
              id: 'opt-stance-family',
              label: '"We’ll keep our doors open—make tea, share notes, and treat Spire Dormitory like found family."',
              tone: 'Warm',
              setsFlag: 's1_stance_family',
              nextTurnId: 'turn-perquisites',
              choice: {
                id: 's1_dorm_stance',
                value: 'family',
                summary: 'Chose to build warm, open-door fellowship with their Spire Dormitory classmates.',
                traits: ['warm', 'collaborative'],
                note: '{pc} promised to make Spire Dormitory feel like home for every anxious initiate.',
                dmHook: 'Kess Bonewhisper and Silken-Dawn Nyala react warmly to this reputation.',
              },
              outcomes: {
                success:
                  'Tunde beams. "That spirit has carried more initiates through brutal winter exams than any textbook in the library. Kess and Nyala in particular will be glad to have neighbors like you."',
              },
            },
            {
              id: 'opt-stance-discipline',
              label: '"We’ll lead by example—punctual, prepared, and ready to pull more than our share of the work."',
              tone: 'Focused',
              setsFlag: 's1_stance_discipline',
              nextTurnId: 'turn-perquisites',
              choice: {
                id: 's1_dorm_stance',
                value: 'discipline',
                summary: 'Committed to earning campus respect through crisp preparation and reliability.',
                traits: ['disciplined', 'dependable'],
                note: '{pc} set out to earn respect through reliability and sharp study habits.',
                dmHook: 'Amara Kofi and Coach Mafika admire this cohort’s work ethic.',
              },
              outcomes: {
                success:
                  'Tunde chuckles knowingly. "Amara Kofi is going to recruit you into her dawn study drills before sunset! Just leave a little room for Kweku’s board-game nights so you don’t burn out."',
              },
            },
            {
              id: 'opt-stance-cautious',
              label: '"We’ll listen first, learn who trusts whom, and keep our eyes open before making promises."',
              tone: 'Guarded',
              setsFlag: 's1_stance_cautious',
              nextTurnId: 'turn-perquisites',
              choice: {
                id: 's1_dorm_stance',
                value: 'cautious',
                summary: 'Resolved to observe campus dynamics quietly before pledging deep trust.',
                traits: ['cautious', 'observant'],
                note: '{pc} preferred to watch and listen closely during orientation week.',
                dmHook: 'Dario Cipher respects a cohort that doesn’t spill secrets to strangers.',
              },
              outcomes: {
                success:
                  'Tunde nods with quiet respect. "Prudence has kept many travelers alive. You and Dario Cipher will understand each other right away—though give this island a chance to surprise you."',
              },
            },
          ],
        },

        'turn-perquisites': {
          id: 'turn-perquisites',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Primary Faculty Mentor & Archivist',
          text: '"Before the formal Introduction Ceremony on the Keyhole Mosaic Dais, every initiate cohort completes at least three orientation assignments across the island and Kafira’s canal market. Settle into Spire Dormitory first, then choose the House perquisites that call to you."',
          isTopicHub: true,
          hubPrompt: 'Ask Tunde for advice on specific perquisites or collect your dormitory keys and head onto campus.',
          options: [
            {
              id: 'opt-ask-perquisites',
              label: 'Review the five orientation assignments posted on Tunde’s cedar board.',
              topicTag: 'Perquisite Board',
              stayOnTurn: true,
              outcomes: {
                success:
                  '"First, unpack at Spire Dormitory—check the cobwebbed spare chamber and the east bathhouse while you’re settling in. Beyond that: Sunstorm Wardens need noisy gremlins cleared from the Storage Barn (bloodless wit earns full praise!); Cascade Weavers need luminous scarlet-cap oil from the eastern banyan grove; Monsoon Scribes have an errand across the Kafira Rain-Market bridge; and Verdant Canopy & Chroniclers’ Hearth ask that you deliver welcome mail and spend an evening trading stories with your Spire Dormitory peers."',
              },
            },
            {
              id: 'opt-ask-barn-tip',
              label: 'Ask what Tunde knows about the pugwampi gremlins nesting in the Storage Barn.',
              topicTag: 'Storage Barn Tip',
              stayOnTurn: true,
              setsFlag: 's1_tunde_barn_tip',
              outcomes: {
                success:
                  '"Pugwampis are spiteful little luck-twisters who adore shiny brass, sweet figs, and mocking anyone who loses their temper," Tunde warns with a wry grin. "They hate sharp resonant chimes—and remember there is an old arcane containment circle etched into the barn flagstones. Study the room before you rush in!"',
              },
            },
            {
              id: 'opt-begin-orientation',
              label: 'Accept the painted island map and brass Spire Dormitory keys, and cross onto campus.',
              concludesConversation: true,
              setsFlag: 's1_interview_complete',
              outcomes: {
                success:
                  'Tunde presses four warm brass keys and a folded vellum map of the ring-canal into your hands. "Welcome to the Sunbough Collegium, initiates. Make your first week one the island remembers—and meet me at the Keyhole Mosaic Dais when you’re ready for the Introduction Ceremony."',
              },
            },
          ],
        },
      },
    },

    's1-aptitude-trials': {
      id: 's1-aptitude-trials',
      type: 'exploration',
      title: 'Five Things on the Teacher’s Table',
      location: 'Sunbough Collegium · Welcome Arch',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'none',
      narration:
        'Tunde pulls a cloth from the low table beside his chair. Under it lie a damp candle stub, a caged songbird’s feather, a lidded basket that hisses, a carved bone and a smooth river stone. "No one fails this part," he says. "I only want to see how each of you thinks. Take up whichever ones speak to you."',
      minHotspotsRequired: 2,
      minHotspotsHint: 'Take up at least two of the objects before you leave for the campus.',
      hotspots: [
        {
          id: 'hs-s1-candle',
          label: 'The Damp Candle',
          description: 'Get the wet stub to burn without a spell. Finding something dry first would help.',
          skill: 'survival',
          dc: 18,
          timeMinutes: 10,
          outcomes: {
            criticalSuccess: 'You shave the wick back to its dry heart and coax up a tall, steady flame. Tunde warms his hands at it, plainly delighted.',
            success: 'The wick spits, smokes and finally catches.',
            failure: 'It smoulders and goes out. "Everyone brings dry tinder the second time," Tunde says kindly.',
          },
        },
        {
          id: 'hs-s1-feather-kind',
          label: 'The Feather: Earn the Songbird’s Trust',
          description: 'Coax the bird the feather came from down to your hand with patience.',
          skill: 'nature',
          dc: 13,
          timeMinutes: 10,
          exclusiveGroup: 's1-feather',
          outcomes: {
            criticalSuccess: 'The bird lands, sings four clear notes and settles in your hair.',
            success: 'The bird hops down onto your wrist and tilts its head at you.',
            failure: 'The bird stays on its branch and scolds you.',
          },
        },
        {
          id: 'hs-s1-feather-stern',
          label: 'The Feather: Command the Songbird',
          description: 'Order the bird down from its branch by force of will.',
          skill: 'intimidation',
          dc: 16,
          timeMinutes: 10,
          exclusiveGroup: 's1-feather',
          outcomes: {
            criticalSuccess: 'The bird drops to the table at once and stands like a soldier.',
            success: 'The bird flutters down, not at all happy about it.',
            failure: 'The bird leaves. Tunde makes a small note.',
          },
        },
        {
          id: 'hs-s1-snake-lore',
          label: 'The Basket: Hear the Snake’s Secret',
          description: 'Listen for the old spell laid on the snake, which whispers a word to those who understand it.',
          skill: 'occultism',
          dc: 17,
          timeMinutes: 10,
          exclusiveGroup: 's1-snake',
          outcomes: {
            criticalSuccess: 'The snake whispers a word you will never quite forget, and then a second one it has not told anybody.',
            success: 'Between the hisses you make out a single quiet word.',
            failure: 'You hear only an annoyed snake.',
          },
        },
        {
          id: 'hs-s1-snake-eyes',
          label: 'The Basket: Watch the Snake',
          description: 'Study how it moves and what it keeps looking at.',
          skill: 'nature',
          dc: 15,
          timeMinutes: 10,
          exclusiveGroup: 's1-snake',
          outcomes: {
            criticalSuccess: 'It is guarding an egg, and now it knows that you know. It lets you look.',
            success: 'It is guarding something small under the straw.',
            failure: 'It stares back until you look away first.',
          },
        },
        {
          id: 'hs-s1-bone',
          label: 'The Carved Bone',
          description: 'Say whose bone this was and what its carvings ask of the living.',
          skill: 'religion',
          dc: 15,
          timeMinutes: 10,
          outcomes: {
            criticalSuccess: 'You read the whole prayer aloud. For a moment the arcade is very quiet.',
            success: 'A blessing for travellers, carved by somebody’s grandchild.',
            failure: 'You can tell it is old, and that somebody loved it.',
          },
        },
        {
          id: 'hs-s1-stone',
          label: 'The River Stone',
          description: 'Carry the stone across the arcade’s wet rail and back without dropping it.',
          skill: 'acrobatics',
          dc: 17,
          timeMinutes: 10,
          outcomes: {
            criticalSuccess: 'You go over and back at a run and set the stone down without a click.',
            success: 'A wobble in the middle, but the stone and you both make it.',
            failure: 'The stone goes into the canal. Tunde takes an identical one out of his sleeve.',
          },
        },
      ],
      returnNodeId: 's1-interview',
      nextNodeId: 's1-campus-hub',
      nextLabel: 'Take the Dormitory Keys and Cross onto Campus',
    },

    's1-campus-hub': {
      id: 's1-campus-hub',
      type: 'hub',
      title: 'Sunbough Island · Orientation Week',
      location: 'The Sunbough Collegium Campus',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'full',
      restReason: 'Spire Dormitory beds and dining hall meals allow full overnight recovery between campus tasks.',
      narration:
        'Sunlight dances across the ring-canal surrounding the Collegium island as river barges glide beneath arched stone bridges. Complete at least three orientation assignments across the campus—from settling into Spire Dormitory and negotiating with the Storage Barn gremlins to browsing Kafira’s Rain-Market and trading evening stories with your classmates—before gathering at the Keyhole Mosaic Dais for the Introduction Ceremony.',
      maxTimeSegments: 5,
      minTimeSegmentsRequired: 3,
      segmentMinutes: 120,
      climaxNodeId: 's1-intro-ceremony-combat',
      climaxLabel: 'Attend the Introduction Ceremony',
      leads: [
        {
          id: 'lead-spire-dorm',
          title: 'Spire Dormitory & East Bathhouse',
          location: 'Spire Dormitory (Southeast Campus)',
          category: 'Investigation',
          description:
            'Unpack in Spire Dormitory, inspect the cobwebbed room and mosaic lounge, greet your dormmates, and answer a startled cry from the steaming East Bathhouse.',
          targetNodeId: 's1-spire-dorm',
          timeCostSegments: 1,
        },
        {
          id: 'lead-storage-barn',
          title: 'Storage Barn Gremlin Sweep',
          location: 'Storage Barn (Northwest Campus)',
          category: 'Conversation',
          description:
            'Sunstorm Wardens Perquisite: Scout the curved timber Storage Barn and confront Gremlin Boss Skrik-Tooth’s quartet of pugwampis—through clever parley, arcane chimes, or steel.',
          targetNodeId: 's1-barn-approach',
          timeCostSegments: 1,
        },
        {
          id: 'lead-scarlet-caps',
          title: 'Scarlet Cap Grove Harvest',
          location: 'Botanical Groves (East Campus)',
          category: 'Optional Combat',
          description:
            'Cascade Weavers Perquisite: Gather luminous ritual oil from beneath the great banyan while dealing with Umbo, the toadstool-keeper who guards it.',
          targetNodeId: 's1-scarlet-clearing-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-rain-market',
          title: 'Kafira Rain-Market Errand',
          location: 'Kafira Canal Market',
          category: 'Investigation',
          description:
            'Monsoon Scribes Perquisite: Cross the northern bridge into Kafira’s bustling canal stalls to haggle with Scribe-Merchant Halima, corral escaped singing-chicks, and trade rumors with barge polesmen.',
          targetNodeId: 's1-rain-market',
          timeCostSegments: 1,
        },
        {
          id: 'lead-dorm-peers',
          title: 'Canopy Mail & Evening Stories',
          location: 'Spire Dormitory Lounge',
          category: 'Conversation',
          description:
            'Verdant Canopy & Chroniclers’ Hearth Perquisite: Deliver faculty welcome letters and spend a lively evening getting to know Kess, Amara, Zahir, Dario, and Silken-Dawn Nyala.',
          targetNodeId: 's1-mail-and-stories',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.campusOverview.url,
        aspectRatio: '3 / 4',
        startXPct: 48,
        startYPct: 50,
        ambientHint:
          'River barges glide around the circular island canal while students crisscross the stone bridges between halls.',
        markers: [
          {
            id: 'mk-spire-dorm',
            label: 'Spire Dormitory',
            subtitle: 'Initiate Housing & East Bath',
            kind: 'hub_lead',
            xPct: 76,
            yPct: 68,
            hubLeadId: 'lead-spire-dorm',
            targetNodeId: 's1-spire-dorm',
          },
          {
            id: 'mk-storage-barn',
            label: 'Storage Barn',
            subtitle: 'Sunstorm Wardens Perquisite',
            kind: 'hub_lead',
            xPct: 36,
            yPct: 26,
            hubLeadId: 'lead-storage-barn',
            targetNodeId: 's1-barn-approach',
          },
          {
            id: 'mk-scarlet-grove',
            label: 'Scarlet Cap Grove',
            subtitle: 'Cascade Weavers Perquisite',
            kind: 'hub_lead',
            xPct: 72,
            yPct: 56,
            hubLeadId: 'lead-scarlet-caps',
            targetNodeId: 's1-scarlet-clearing-combat',
          },
          {
            id: 'mk-rain-market',
            label: 'Kafira Market Bridge',
            subtitle: 'Monsoon Scribes Perquisite',
            kind: 'hub_lead',
            xPct: 63,
            yPct: 14,
            hubLeadId: 'lead-rain-market',
            targetNodeId: 's1-rain-market',
          },
          {
            id: 'mk-dorm-peers',
            label: 'Dormitory Lounge',
            subtitle: 'Evening Stories & Peer Bonds',
            kind: 'hub_lead',
            xPct: 64,
            yPct: 76,
            hubLeadId: 'lead-dorm-peers',
            targetNodeId: 's1-mail-and-stories',
          },
          {
            id: 'mk-ceremony-stage',
            label: 'Keyhole Ceremony Dais',
            subtitle: 'Chapter 1 Climax · Introduction Ceremony',
            kind: 'climax',
            xPct: 41,
            yPct: 89,
            targetNodeId: 's1-intro-ceremony-combat',
          },
        ],
      },
    },

    's1-spire-dorm': {
      id: 's1-spire-dorm',
      type: 'exploration',
      title: 'Settling into Spire Dormitory',
      location: 'Spire Dormitory · Central Mosaic Lounge',
      backdropUrl: SUNBOUGH_MAPS.spireDormitory.url,
      restAvailability: 'short_only',
      narration:
        'Spire Dormitory welcomes you into a sun-dappled mosaic lounge ringed with potted ferns, woven rugs, and twin corridors branching to residential rooms and curved sandstone bathhouses. A speckled hen perches protectively on a walking stick outside the southwest wing, eyeing a dusty cobwebbed room—and then a sudden splash, a clatter of soap bowls, and a startled shout ring out from the steaming East Bathhouse!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect the dormitory lounge, speak with Kess Bonewhisper, or check the steaming East Bathhouse before stepping in.',
      hotspots: [
        {
          id: 'hs-dorm-cobwebs',
          label: 'Inspect the Cobwebbed Southwest Room',
          description:
            'Thick silk curtains an unoccupied initiate chamber along the southern wing. Look closely before brushing it aside.',
          skill: 'nature',
          dc: 13,
          timeMinutes: 10,
          setFlagOnSuccess: 's1_dorm_cobweb_checked',
          lootFound: {
            name: 'Pressed Silverleaf Bookmark',
            gpValue: 5,
            description: 'Left behind by a past Cascade Weaver initiate; grants crisp notes during study.',
          },
          outcomes: {
            criticalSuccess:
              'You recognize harmless garden-weaver silk and spot a neatly wrapped silverleaf bookmark tucked inside the desk drawer, untouched by pests—alongside an old student note warning that "the east pipes rattle whenever river rains rise."',
            success:
              'The webs belong to ordinary house spiders, not the venomous kind—clearing them reveals a dry, cozy spare room and a forgotten silverleaf bookmark.',
            failure:
              'You brush away armfuls of sticky webbing without finding anything unusual, though the floorboards smell faintly of wet red clay.',
          },
        },
        {
          id: 'hs-dorm-drain',
          label: 'Examine the East Bathhouse Drain Grates',
          description:
            'Listen at the archway leading to the steaming East Bathhouse and study the tracks on the wet tiles.',
          checkAction: 'seek',
          dc: 14,
          timeMinutes: 10,
          setFlagOnSuccess: 's1_dorm_bath_inspected',
          noticesSeedId: 'seed-bathhouse-drains',
          outcomes: {
            criticalSuccess:
              'Red-clay mud streaks the bronze drain grate—something pried the bars loose from below! Through the rising steam you spot two skeins of living spell-light, tumbling over each other like kittens made of thread and sparks.',
            success:
              'Wet tracks and smears of subterranean red clay lead straight from the bathhouse drain toward the warm pool, where two tangles of loose magic drift and crackle.',
            failure:
              'Thick bath steam clouds your view, though you hear unmistakable chittering and splashing behind the mosaic alcove.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.spireDormitory.url,
        aspectRatio: '33 / 22',
        startXPct: 50,
        startYPct: 52,
        ambientHint: 'Warm steam drifts from the twin curved bathhouses at the northern corners while classmates peek nervously down the east hall.',
        markers: [
          {
            id: 'mk-dorm-kess',
            label: 'Kess Bonewhisper & Pebble',
            subtitle: 'Anxious Dormmate in the Lounge',
            kind: 'conversation',
            xPct: 50,
            yPct: 44,
            npcId: 'kess-bonewhisper',
            npcName: 'Kess Bonewhisper',
            npcRole: 'Bonekeeper-in-Training · Monsoon Scribes',
            inlineDialogue: {
              greeting:
                'A small hyena-kin initiate clutches her walking stick while a fiercely alert speckled hen ruffles its feathers on her shoulder. "Oh! Thank the ancestors, new neighbors! I only went to fetch clean towels and something with WAY too many legs dropped out of the east bathhouse steam! Please tell me you’re better with giant bugs than I am!"',
              options: [
                {
                  id: 'inl-kess-reassure',
                  label: 'Reassure Kess calmly and tell her to keep Pebble safe in the lounge while you clear the bath.',
                  skill: 'diplomacy',
                  dc: 13,
                  stayOnTurn: true,
                  setsFlag: 's1_kess_reassured',
                  choice: {
                    id: 's1_kess_first_impression',
                    value: 'reassured',
                    summary: 'Calmed an anxious Kess Bonewhisper during the Spire Dormitory bathhouse scare.',
                    traits: ['protective', 'kind'],
                  },
                  outcomes: {
                    criticalSuccess:
                      'Kess lets out a shaky laugh and her ears perk straight up. "You really mean it? Pebble, stand down—they’ve got this! Here, take my spare sprig of camphor reed; bugs hate the smell and it clears bath steam fast."',
                    success:
                      'Kess nods gratefully, cradling Pebble to her chest. "Thank you! I’ll watch the hallway door so nothing slips into anyone’s trunk."',
                    failure:
                      'Kess still looks rattled, though she steps back behind a mosaic planter out of harm’s way.',
                  },
                },
                {
                  id: 'inl-kess-ask-bugs',
                  label: 'Ask if she saw where the creatures climbed into the bathhouse from.',
                  stayOnTurn: true,
                  setsFlag: 's1_kess_saw_grate',
                  outcomes: {
                    success:
                      '"Right out of the bronze floor drain!" Kess whispers, shivering. "The grate was tilted sideways with red mud smeared around the rim—almost like something pushed it up from underneath!"',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-dorm-webs',
            label: 'Cobwebbed Room',
            kind: 'skill_check',
            xPct: 30,
            yPct: 68,
            hotspotId: 'hs-dorm-cobwebs',
          },
          {
            id: 'mk-dorm-east-bath',
            label: 'East Bathhouse Drain',
            kind: 'skill_check',
            xPct: 86,
            yPct: 26,
            hotspotId: 'hs-dorm-drain',
          },
          {
            id: 'mk-dorm-fight',
            label: 'Clear the East Bathhouse',
            kind: 'exit',
            xPct: 87,
            yPct: 44,
            targetNodeId: 's1-dorm-bath-combat',
          },
        ],
      },
      returnNodeId: 's1-campus-hub',
      nextNodeId: 's1-dorm-bath-combat',
      nextLabel: 'Confront the Pests in the East Bathhouse',
    },

    's1-dorm-bath-combat': {
      id: 's1-dorm-bath-combat',
      type: 'combat',
      title: 'East Bathhouse Skirmish',
      location: 'Spire Dormitory · East Bathhouse',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.dormBath),
      victoryFlag: 's1_dorm_bath_cleared',
      victoryNarration:
        'With the last threads of loose magic unravelled, Kess Bonewhisper pokes her head around the archway with Pebble clucking triumphantly, followed by Amara Kofi and Zahir Slypaw applauding from the tiled corridor. Together you wedge the loose bronze drain grate shut with iron pins—and notice fresh scrape marks along its underside.',
      allowPostCombatRecovery: true,
      nextNodeId: 's1-campus-hub',
    },

    's1-barn-approach': {
      id: 's1-barn-approach',
      type: 'exploration',
      title: 'Scouting the Storage Barn',
      location: 'Sunbough Storage Barn · East Doors',
      backdropUrl: SUNBOUGH_MAPS.storageBarn.url,
      restAvailability: 'short_only',
      narration:
        'High-pitched giggling, clattering wooden scoops, and the thump of rolling grain barrels echo inside the curved timber Storage Barn. Peering through the cracked east doors, you spot four jackal-eared pugwampi gremlins capering across raised loading platforms above a glowing cyan containment circle. A particularly pompous gremlin wearing a stolen brass dining bell as a hat barks orders from the northern loft.\n\nSunstorm Warden monitors prize clever, bloodless resolutions just as highly as crisp swordplay—scout the barn carefully before stepping into view to parley.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Study the containment circle or spy on the gremlins’ hoard before opening parley.',
      hotspots: [
        {
          id: 'hs-barn-circle',
          label: 'Study the Glowing Containment Circle',
          description:
            'Inspect the cyan arcane glyphs etched into the flagstones before the northwest platform stairs.',
          skill: 'arcana',
          dc: 14,
          timeMinutes: 10,
          checkAction: 'identify-magic',
          setFlagOnSuccess: 's1_barn_circle_known',
          outcomes: {
            criticalSuccess:
              'It is an old Sunstorm containment sigil designed to quiet spilled alchemical dust—and striking its outer ring with metal releases a sharp harmonic hum that sets fey teeth on edge! That trick will rattle the pugwampis badly if you use it during parley.',
            success:
              'The circle is completely safe to cross—and tapping its rune border with a silver coin or staff produces a clear harmonic chime that unsettles small fey.',
            failure:
              'The weathered cyan runes shimmer brightly against the flagstones, though their exact resonance escapes you from the doorway.',
          },
        },
        {
          id: 'hs-barn-hoard',
          label: 'Watch What the Gremlins Are Hoarding on the Platforms',
          description:
            'Observe the pugwampis’ antics from the doorway shadow to learn what they actually want—and why they came here.',
          checkAction: 'seek',
          dc: 13,
          timeMinutes: 10,
          setFlagOnSuccess: 's1_barn_bait_found',
          outcomes: {
            criticalSuccess:
              'Two clues jump out at once: first, they are stuffing their pockets with sweet dried river figs from a split southern crate; second, their paws are caked in wet subterranean red clay, and they keep glancing nervously at a boarded floor vent as if hiding from something below!',
            success:
              'The gremlins are obsessed with a split crate of dried river figs and shiny brass tableware—and they look far jumpier than usual, constantly checking the floor vents behind them.',
            failure:
              'Barrels and kicking little heels blur together in the lantern light—all you can tell is that there are four of them and they love making a racket.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.storageBarn.url,
        aspectRatio: '12 / 16',
        startXPct: 86,
        startYPct: 48,
        ambientHint: 'Lantern light flickers across stacked grain barrels, dried-fig crates, and the glowing cyan runes on the stone floor.',
        markers: [
          {
            id: 'mk-barn-circle',
            label: 'Arcane Containment Circle',
            subtitle: 'Study the Cyan Floor Glyphs',
            kind: 'skill_check',
            xPct: 39,
            yPct: 31,
            hotspotId: 'hs-barn-circle',
          },
          {
            id: 'mk-barn-hoard',
            label: 'Platform Hoard & Fig Crates',
            subtitle: 'Observe the Gremlins’ Motives',
            kind: 'skill_check',
            xPct: 72,
            yPct: 72,
            hotspotId: 'hs-barn-hoard',
          },
          {
            id: 'mk-barn-parley',
            label: 'Step Inside & Parley with Skrik-Tooth',
            subtitle: 'Multi-Turn Negotiation or Confrontation',
            kind: 'exit',
            xPct: 58,
            yPct: 48,
            targetNodeId: 's1-barn-parley',
          },
        ],
      },
      returnNodeId: 's1-campus-hub',
      nextNodeId: 's1-barn-parley',
      nextLabel: 'Step Into the Barn & Confront Gremlin Boss Skrik-Tooth',
    },

    's1-barn-parley': {
      id: 's1-barn-parley',
      type: 'conversation',
      title: 'Parley in the Storage Barn',
      location: 'Sunbough Storage Barn · Central Floor',
      backdropUrl: SUNBOUGH_MAPS.storageBarn.url,
      restAvailability: 'none',
      restReason: 'Four jittery pugwampis are staring straight down at you from the rafters.',
      introNarration:
        'As you swing the timber barn door wide, all four pugwampis freeze mid-caper. Their self-proclaimed chief—a scrawny gremlin wearing a dented brass dining bell askew over one jackal ear—hops onto the northern railing and shakes a stolen soup ladle at you.\n\n"Halt, tall-knees! Book-sniffers! This barn is now the Sovereign Kingdom of Skrik-Tooth the Magnificent! Step one boot onto our sparkly blue rug and we’ll rain bad luck and barley sacks right onto your shiny school robes!"',
      startTurnId: 'turn-rafters',
      returnNodeId: 's1-campus-hub',
      nextNodeId: 's1-storage-barn-combat',
      turns: {
        'turn-rafters': {
          id: 'turn-rafters',
          speakerName: 'Gremlin Boss Skrik-Tooth',
          speakerRole: 'Self-Proclaimed Barn Monarch · Pugwampi',
          text: '"Heh-heh! Well? Did your shiny teachers send baby mages to sweep us out? Go on—say something funny before my boys drop a flour barrel on your heads!"',
          isTopicHub: true,
          hubPrompt: 'Use clues you discovered outside, read Skrik-Tooth’s bluster, or try a bold gambit.',
          options: [
            {
              id: 'opt-barn-chime-ploy',
              label: '[Rune Clue] Tap the glowing containment circle’s outer ring to unleash a fey-rattling harmonic chime.',
              tone: 'Clever',
              requiresFlag: 's1_barn_circle_known',
              skill: 'arcana',
              dc: 13,
              setsFlag: 's1_gremlins_rattled',
              nextTurnId: 'turn-rattled',
              outcomes: {
                criticalSuccess:
                  'A crisp, singing chord blooms from the cyan runes! All four pugwampis clap their paws over their huge ears, yelping as Skrik-Tooth’s brass bell hat vibrates like an angry hornet and tumbles down the stairs!',
                success:
                  'The containment ring hums with a sharp silver-bright tone that makes the pugwampis’ ears flatten in instant misery. Skrik-Tooth scrambles backward behind a crate, suddenly eager to talk!',
                failure:
                  'The rune emits only a faint dull thrum—Skrik-Tooth cackles triumphantly, though the gremlins still shift nervously on the rafters.',
              },
            },
            {
              id: 'opt-barn-fig-offer',
              label: '[Hoard Clue] Hold up a full sack of dried river figs and offer royal tribute if they march out peacefully.',
              tone: 'Shrewd',
              requiresFlag: 's1_barn_bait_found',
              skill: 'diplomacy',
              dc: 13,
              setsFlag: 's1_gremlins_tempted',
              nextTurnId: 'turn-bargain',
              outcomes: {
                criticalSuccess:
                  'Every pugwampi eye locks onto the fig sack in synchronized greed. Skrik-Tooth puffs out his tiny chest: "Aha! Finally, scholars who recognize royal tribute! Keep talking, tall-knees—how many figs are we discussing?"',
                success:
                  'Skrik-Tooth lowers his ladle an inch, nose twitching at the sweet scent of dried figs. "Hmm... a tributary treaty, eh? Come closer and let’s hear your terms!"',
                failure:
                  'Skrik-Tooth scoffs loudly—"We already HAVE figs! Why settle for one sack when we rule the whole barn?"—though two of his followers still eye the pouch hungrily.',
              },
            },
            {
              id: 'opt-barn-sense-fear',
              label: '[Sense Motive] Study why four chaotic gremlins are huddled indoors instead of causing mischief outside.',
              topicTag: 'Sense Motive',
              dc: 14,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's1_gremlins_fled_underground',
              outcomes: {
                criticalSuccess:
                  'Skrik-Tooth’s bravado is paper-thin! Every few seconds his eyes flick to the boarded floor drain—they aren’t invading the barn out of greed; something down in the red-clay tunnels *scared* them out of their old warren!',
                success:
                  'Beneath the loud cackling, these pugwampis are spooked—they’re treating the locked barn like a fortress against something below.',
                failure:
                  'They seem like ordinary hyperactive gremlins drunk on stolen grain dust and sheer mischief.',
                criticalFailure:
                  'You’re fairly certain Skrik-Tooth is stalling because a dozen more gremlins are hiding inside the barrels.',
              },
            },
            {
              id: 'opt-barn-bluff-wardens',
              label: 'Bluff that Sunstorm Wardens are about to ignite the floor circle with cleansing fire unless they bolt now.',
              tone: 'Cunning',
              skill: 'deception',
              dc: 15,
              checkAction: 'lie',
              isSecret: true,
              setsFlag: 's1_gremlins_rattled',
              nextTurnId: 'turn-rattled',
              outcomes: {
                criticalSuccess:
                  'Your calm, deadpan warning about "standard third-bell thermal sterilization" drains every drop of swagger from Skrik-Tooth’s face. Two pugwampis immediately drop their loot and sprint for the stairs!',
                success:
                  'Skrik-Tooth peers down at the glowing blue runes, swallowing hard. "Wait—wait! Nobody said the blue rug gets HOT! Hold your fire, mages!"',
                failure:
                  'Skrik-Tooth snorts and flicks a peanut shell at your nose. "Nice try! We danced on those runes all morning and didn’t even singe a whisker!"',
              },
            },
            {
              id: 'opt-barn-diplomacy-plain',
              label: 'Appeal solemnly to "King Skrik-Tooth’s" dignity and propose a treaty to relocate outside the canal wall.',
              tone: 'Diplomatic',
              skill: 'diplomacy',
              dc: 15,
              checkAction: 'make-impression',
              setsFlag: 's1_gremlins_tempted',
              nextTurnId: 'turn-bargain',
              outcomes: {
                criticalSuccess:
                  'Calling him "Your Resplendent Smallness" melts Skrik-Tooth’s hostility on the spot. He bows so low his brass bell slides over his eyes: "At last! Proper diplomatic protocol!"',
                success:
                  'Flattered despite himself, Skrik-Tooth waves his followers down. "Alright, alright—the throne will hear your embassy’s proposal!"',
                failure:
                  'Skrik-Tooth blows a loud raspberry from the rafters. "Treaties are for boring quill-chewers!"',
              },
            },
            {
              id: 'opt-barn-intimidate',
              label: 'Step forward with weapons bared and command the gremlins to drop the stolen goods or answer to steel.',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 15,
              checkAction: 'coerce',
              setsFlag: 's1_gremlins_rattled',
              nextTurnId: 'turn-rattled',
              outcomes: {
                criticalSuccess:
                  'Your booming challenge echoes off the curved roof beams. All four pugwampis yelp and tumble backward off the railing, hands thrown high!',
                success:
                  'Skrik-Tooth’s knees knock loudly against the timber rail. "Eek! Don’t swing that near the bell—we can talk! We’re very reasonable monarchs!"',
                failure:
                  'Skrik-Tooth bares needle-sharp teeth and shrieks: "GET ’EM, BOYS! KNOCK THEIR HATS OFF!"',
              },
            },
            {
              id: 'opt-barn-fight-now',
              label: 'Waste no more words—rush the platforms and drive the gremlins out by force.',
              concludesConversation: true,
              choice: {
                id: 's1_barn_resolution',
                value: 'combat',
                summary: 'Chose swift tactical force to clear the pugwampis from the Storage Barn.',
                traits: ['decisive'],
              },
              outcomes: {
                success:
                  'Skrik-Tooth lets out a wild battle-cackle and kicks a grain scoop down the stairs as the pugwampis scatter into skirmish positions!',
              },
            },
          ],
        },

        'turn-rattled': {
          id: 'turn-rattled',
          speakerName: 'Gremlin Boss Skrik-Tooth',
          speakerRole: 'Thoroughly Rattled Pugwampi',
          text: 'Skrik-Tooth clutches his big ears and peers nervously over the railing, his earlier swagger gone. "Alright, alright, truce! Don’t ring the glowing floor again—and don’t poke us with pointy bits! We didn’t even WANT to bunk in your dusty grain barn, honest!"',
          isTopicHub: true,
          hubPrompt: 'Press Skrik-Tooth for information about what drove them here, then decide their fate.',
          options: [
            {
              id: 'opt-ask-who-pushed-them',
              label: 'Demand to know what frightened four pugwampis out of their tunnels in the first place.',
              topicTag: 'Interrogate',
              skill: 'diplomacy',
              dc: 13,
              stayOnTurn: true,
              setsFlag: 's1_skrik_confession',
              noticesSeedId: 'seed-subterranean-chime',
              outcomes: {
                criticalSuccess:
                  'Skrik-Tooth shivers and drops his voice to a terrified hiss. "The quiet stone-walker! Down in the red-clay roots under the big tree-library! They wear dust like a cloak, melt solid rock like warm butter, and whistle up giant beetles and wasps to chase anyone who won’t obey! They gave that show-off Kurshkin shiny brass chimes to ruin your big school party—we just ran up the nearest drain pipe to hide!"',
                success:
                  'Skrik-Tooth fidgets nervously. "A scary earth-mage down in the red-clay tunnels beneath your island! Calls giant bugs like hounds and handed brass noisemakers to Kurshkin and her tinkerer. We wanted no part of it!"',
                failure:
                  'Skrik-Tooth mutters darkly about "big mean bugs and loud brass whistles down below," refusing to say more while looking terrified of the floorboards.',
              },
            },
            {
              id: 'opt-demand-bell-and-escort',
              label: 'Have them return the stolen dining bell and escort all four safely out the south canal gate.',
              tone: 'Merciful',
              concludesConversation: true,
              setsFlag: 's1_barn_peaceful',
              choice: {
                id: 's1_barn_resolution',
                value: 'peaceful',
                summary: 'Outwitted and peacefully escorted Gremlin Boss Skrik-Tooth’s band off campus without bloodshed.',
                traits: ['clever', 'merciful'],
                note: '{pc} resolved the Storage Barn infestation without shedding a drop of blood.',
                dmHook: 'Sunstorm Wardens praise this restraint; Lore-Keeper Tunde brings it up in Chapter 2.',
              },
              outcomes: {
                success:
                  'Skrik-Tooth reluctantly sets the brass dining bell on the top step, tips an imaginary crown, and leads his chattering quartet briskly out the south alley gate toward the far reeds. Sunstorm Warden monitors sign off on your perquisite slip with genuine admiration!',
              },
            },
            {
              id: 'opt-rattled-fight',
              label: 'Refuse to trust a pugwampi’s word—subdue them right here before they cause more trouble.',
              concludesConversation: true,
              choice: {
                id: 's1_barn_resolution',
                value: 'combat',
                summary: 'Refused to trust the pugwampis’ surrender and subdued them in the Storage Barn.',
                traits: ['stern'],
              },
              outcomes: {
                success:
                  'Realizing you mean to fight anyway, Skrik-Tooth screeches and leaps across the rafters as his kin draw tiny wicked daggers!',
              },
            },
          ],
        },

        'turn-bargain': {
          id: 'turn-bargain',
          speakerName: 'Gremlin Boss Skrik-Tooth',
          speakerRole: 'Pugwampi Negotiator',
          text: 'Skrik-Tooth hops down to the mid-landing, folding his skinny arms with exaggerated grandeur while his three lieutenants drool over the promise of dried figs. "Now THAT is civilized statecraft! Give us a generous bundle of dried figs and promise not to sick the campus owls on us, and the Sovereign Kingdom of Skrik-Tooth shall relocate to greener reeds across the river!"',
          isTopicHub: true,
          hubPrompt: 'Trade information before sealing the treaty, or finalize the bloodless escort.',
          options: [
            {
              id: 'opt-trade-figs-for-secrets',
              label: 'Offer an extra handful of figs if Skrik-Tooth tells you who else is sneaking around campus.',
              topicTag: 'Trade Secrets',
              skill: 'diplomacy',
              dc: 13,
              stayOnTurn: true,
              setsFlag: 's1_skrik_confession',
              noticesSeedId: 'seed-subterranean-chime',
              outcomes: {
                criticalSuccess:
                  'Skrik-Tooth snatches a fig, chews happily, and leans in conspiratorially. "Fair trade! Watch your backs at that fancy outdoor mosaic ceremony—Kurshkin and her snap-happy tinkerer Havvix took shiny brass chimes from a quiet stone-walker who lives under the Tree-Stump Library. That earth-mage commands giant bugs and melts stone walls! Smart gremlins like us? We’re taking our figs far away from that mess!"',
                success:
                  'Between loud bites of dried fig, Skrik-Tooth warns you that a gremlin named Kurshkin was paid in brass trinkets by a mysterious underground stone-shaper to disrupt your upcoming Introduction Ceremony.',
                failure:
                  'Skrik-Tooth shrugs with his mouth full. "Dunno names—just nasty Kurshkin with her shiny brass bells hanging around the south stairs. Now hand over the rest of the snack!"',
              },
            },
            {
              id: 'opt-seal-treaty',
              label: 'Shake on the "Treaty of the Dried Fig," reclaim the brass bell, and walk them to the south bridge.',
              tone: 'Diplomatic',
              concludesConversation: true,
              setsFlag: 's1_barn_peaceful',
              choice: {
                id: 's1_barn_resolution',
                value: 'peaceful',
                summary: 'Brokered the "Treaty of the Dried Fig" to relocate Skrik-Tooth’s gremlins off Sunbough Island.',
                traits: ['diplomatic', 'creative'],
                note: '{pc} turned a chaotic gremlin infestation into a bloodless diplomatic triumph.',
                dmHook: 'Faculty and Verdant Canopy scholars celebrate this creative resolution in Chapter 2.',
              },
              outcomes: {
                success:
                  'With mock-solemn bows and stuffed pockets, Skrik-Tooth returns the dining bell and leads his band cheerfully across the south canal bridge without breaking a single lantern. The Sunstorm Warden stewards laugh in astonishment and stamp your perquisite parchment with a gold seal!',
              },
            },
            {
              id: 'opt-break-bargain',
              label: 'Spring an ambush while Skrik-Tooth has stepped down from the high rafters.',
              concludesConversation: true,
              choice: {
                id: 's1_barn_resolution',
                value: 'combat',
                summary: 'Used parley to draw the pugwampis lower before launching a decisive strike.',
                traits: ['ruthless'],
              },
              outcomes: {
                success:
                  'Skrik-Tooth shrieks "TREACHERY!" and tumbles backward into cover as the Storage Barn erupts into melee!',
              },
            },
          ],
        },
      },
    },

    's1-storage-barn-combat': {
      id: 's1-storage-barn-combat',
      type: 'combat',
      title: 'Storage Barn Gremlins',
      location: 'Sunbough Storage Barn',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.storageBarn),
      victoryFlag: 's1_barn_cleared',
      victoryNarration:
        'The last pugwampi bolts out through the south alley door with its ears flattened, leaving behind a dented brass dining bell and muddy red-clay paw prints beside the floor grate. Sunstorm Warden monitors inspect the intact grain stores and sign off on your cohort’s perquisite slip.',
      allowPostCombatRecovery: true,
      nextNodeId: 's1-campus-hub',
    },

    's1-scarlet-clearing-combat': {
      id: 's1-scarlet-clearing-combat',
      type: 'combat',
      title: 'Scarlet Cap Clearing',
      location: 'Botanical Groves · Great Banyan',
      restAvailability: 'short_only',
      freshMedicineIngredients: true,
      wildernessMedicine: true,
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.scarletClearing),
      victoryFlag: 's1_scarlet_oil_harvested',
      victoryNarration:
        'With Umbo the toadstool-keeper driven off beneath the sprawling banyan canopy, you carefully siphon luminous scarlet-cap oil into glass phials for Instructor Koride’s reagent pantry. Even here on the eastern edge of the island, you notice fresh beetle burrows churned up through the mossy roots.',
      allowPostCombatRecovery: true,
      nextNodeId: 's1-campus-hub',
    },

    's1-rain-market': {
      id: 's1-rain-market',
      type: 'exploration',
      title: 'Kafira Rain-Market Scavenger Run',
      location: 'Kafira Canal Market',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'short_only',
      narration:
        'A warm afternoon sunshower turns Kafira’s canal-side market into a kaleidoscope of oiled-cloth awnings, sizzling plantain stalls, ginger steam, and laughing vendors. The Monsoon Scribes entrusted your cohort with a classic first-week test of practical grace: recover three escaped singing-chicks, haggle with sharp-eyed Scribe-Merchant Halima for genuine waterproof archival ink, and listen to the river-folk who know every ripple around Sunbough Island.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Complete at least two market errands or vendor conversations before returning across the campus bridge.',
      hotspots: [
        {
          id: 'hs-market-chicks',
          label: 'Track & Catch the Escaped Singing-Chicks',
          description:
            'Follow soft trilling chirps through woven spice baskets and pottery stalls without toppling a ceramicist’s display.',
          skill: 'survival',
          dc: 14,
          timeMinutes: 20,
          setFlagOnSuccess: 's1_market_chicks_saved',
          outcomes: {
            criticalSuccess:
              'You hum a soft river-sparrow trill and scatter cracked millet along the awning—all three bright-plumed chicks hop straight into your basket! Poultry Keeper Ojo cheers so loudly half the canal claps, and slips a jar of honeyed river nuts into your satchel.',
            success:
              'After a nimble dash under the fruit awnings and a gentle catch behind a ginger crate, you scoop up every stray chick safe, warm, and dry.',
            failure:
              'A drenched, hilarious chase ends with two chicks safely cradled and a grinning market apprentice helping corral the third.',
          },
        },
        {
          id: 'hs-market-ink',
          label: 'Inspect & Haggle for Monsoon-Proof Archival Ink',
          description:
            'Verify the resin seal on Scribe-Merchant Halima’s sepia-shellac flasks so the Monsoon Scribes get genuine archival ink rather than watered dye.',
          skill: 'society',
          dc: 14,
          timeMinutes: 20,
          setFlagOnSuccess: 's1_market_ink_secured',
          goldFoundGp: 6,
          outcomes: {
            criticalSuccess:
              'You spot the authentic amber-resin seal at a single glance and compliment Halima’s river-gall distillation method. Delighted to meet scholars who respect craft, she knocks 6 gp off the faculty voucher and insists your cohort keep the rebate!',
            success:
              'You tell true sepia-shellac from common lampblack cleanly, securing four sealed flasks well under budget and earning a 6 gp rebate.',
            failure:
              'Halima drives a shrewd bargain and charges full coin, though she chuckles warmly and packs the flasks in waxed reeds so the rain won’t touch them.',
          },
        },
        {
          id: 'hs-market-rumors',
          label: 'Share Tea with Canal Boatmen Near the Campus Bridge',
          description:
            'Chat with barge polesmen unloading red river clay and timber near the Collegium’s stone bridge.',
          skill: 'diplomacy',
          dc: 13,
          timeMinutes: 15,
          checkAction: 'gather-information',
          setFlagOnSuccess: 's1_market_rumors_heard',
          outcomes: {
            criticalSuccess:
              'Boatman Kwame leans close over his steaming tin cup: "Three nights running I’ve watched pale little shadows slipping down the storm culverts under your big Tree-Stump Library—and twice I’ve seen a hooded figure in a dusty grey cloak paying canal smugglers for oil and blasting chalk! Careful on that island, young scholars."',
            success:
              'A seasoned boatman lowers his voice: "Three nights running I’ve seen pale little shadows slipping down the storm culverts under the old Tree-Stump Library."',
            failure:
              'The boatmen joke warmly about first-year initiates chasing their hats in the river breeze, offering friendly banter but little concrete gossip.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.campusOverview.url,
        aspectRatio: '3 / 4',
        startXPct: 62,
        startYPct: 14,
        ambientHint: 'Warm rain drums on painted canvas awnings along Kafira’s bustling north canal bank.',
        markers: [
          {
            id: 'mk-mkt-halima',
            label: 'Scribe-Merchant Halima’s Stall',
            subtitle: 'Talk Ink Craft & Kafira News',
            kind: 'conversation',
            xPct: 74,
            yPct: 12,
            npcName: 'Scribe-Merchant Halima',
            npcRole: 'Archival Ink Maker · Kafira Market',
            inlineDialogue: {
              greeting:
                'A silver-haired artisan taps a brass pipette against rows of jewel-colored ink bottles beneath a marigold awning. "Fresh Collegium faces! Let me guess—Monsoon Scribes sent you for waterproof sepia before the monsoon hits, eh? Tell me, young initiates: do your teachers still teach students to listen to the city, or only to dusty scrolls?"',
              options: [
                {
                  id: 'inl-halima-respect',
                  label: 'Tell Halima the city and the Collegium are one living river—and ask how Kafira sees the academy.',
                  skill: 'diplomacy',
                  dc: 14,
                  stayOnTurn: true,
                  setsFlag: 's1_market_halima_ally',
                  choice: {
                    id: 's1_kafira_reputation',
                    value: 'humble',
                    summary: 'Earned Scribe-Merchant Halima’s respect by honoring Kafira’s artisans as equals.',
                    traits: ['humble', 'civic-minded'],
                  },
                  outcomes: {
                    criticalSuccess:
                      'Halima beams and slides an extra wax-sealed vial across the counter. "Now THAT is the Sunbough spirit! Most Kafira folk love the school—just watch out for smugglers around the lower canals lately; someone’s been buying up unusual brass chimes and tunnel chalk."',
                    success:
                      'Halima nods warmly. "Good answer! Keep treating market-folk like neighbors instead of errand-runners, and this city will have your back when you need it."',
                    failure:
                      'Halima chuckles dryly. "Pretty words! Come back after mid-terms when your robes are ink-stained and we’ll see."',
                  },
                },
                {
                  id: 'inl-halima-craft',
                  label: 'Discuss shellac resin ratios and ask if anyone else bought bulk survey ink recently.',
                  skill: 'crafting',
                  dc: 14,
                  stayOnTurn: true,
                  setsFlag: 's1_halima_survey_clue',
                  outcomes: {
                    success:
                      'Halima pauses, tapping her chin. "Funny you ask—two weeks back a gaunt hooded customer paid in old stamped silver for waterproof chalk and limestone-etching acid. Claimed to be restoring basement masonry, though they smelled of wet cave clay."',
                    failure:
                      'Halima shares a helpful tip about keeping sepia ink out of direct noon glare, though she recalls no unusual buyers.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-mkt-chicks',
            label: 'Spice & Poultry Awnings',
            subtitle: 'Track Escaped Singing-Chicks',
            kind: 'skill_check',
            xPct: 30,
            yPct: 12,
            hotspotId: 'hs-market-chicks',
          },
          {
            id: 'mk-mkt-ink',
            label: 'Archival Ink Inspection',
            subtitle: 'Verify Genuine Sepia-Shellac',
            kind: 'skill_check',
            xPct: 68,
            yPct: 18,
            hotspotId: 'hs-market-ink',
          },
          {
            id: 'mk-mkt-boats',
            label: 'Canal Boatman’s Pier',
            subtitle: 'Listen to River Rumors',
            kind: 'skill_check',
            xPct: 48,
            yPct: 16,
            hotspotId: 'hs-market-rumors',
          },
        ],
      },
      returnNodeId: 's1-campus-hub',
      nextNodeId: 's1-campus-hub',
      nextLabel: 'Return Across the Canal Bridge to Campus',
    },

    's1-mail-and-stories': {
      id: 's1-mail-and-stories',
      type: 'downtime',
      title: 'Canopy Mail & Evening Stories in Spire Dormitory',
      location: 'Spire Dormitory · Central Mosaic Lounge',
      backdropUrl: SUNBOUGH_MAPS.spireDormitory.url,
      narration:
        'Amber lanterns sway softly above Spire Dormitory’s painted mosaic tiles as dusk settles over the ring-canal. Having delivered the faculty’s sealed welcome letters across campus, your cohort lingers in the common room with mugs of spiced hibiscus tea and warm flatbread. Five of your fellow first-year initiates—each carrying dreams, quirks, and quiet hopes—invite you to share stories before tomorrow’s Introduction Ceremony.',
      vignettes: [
        {
          id: 'vig-s1-kess',
          title: 'Camphor Tea & Courage with Kess Bonewhisper',
          npcId: 'kess-bonewhisper',
          npcName: 'Kess Bonewhisper',
          npcRole: 'Bonekeeper-in-Training · Monsoon Scribes (Hyena-Kin)',
          location: 'Spire Dormitory West Alcove',
          setup:
            'Kess sits cross-legged on a woven mat, gently braiding dried marigolds around her walking stick while her speckled hen, Pebble, keeps solemn watch over a stack of Monsoon Scribes field notebooks.',
          prompt:
            '"My whole clan pooled silver so I could cross the savannah and study here—and on my very first week I panicked over a bathhouse spider! Tell me honestly: do you ever feel like everyone else on this island already belongs, while you’re still catching your breath?"',
          responses: [
            {
              id: 'resp-kess-empathy',
              label: 'Admit that everyone feels small on day one—and offer to trade Monsoon Scribes study drills together.',
              tone: 'Warm',
              reply:
                'Kess’s eyes glisten and Pebble lets out a soft, approving cluck. "Hearing you say that lifts a boulder off my chest! Deal—you help me steady my nerves before practicals, and I’ll sit up with you whenever a Monsoon Scribes exam goes sideways so a slip never turns into disaster."',
              setsFlag: 's1_bonded_kess',
              choice: {
                id: 's1_dorm_evening',
                value: 'kess-empathy',
                summary: 'Shared candid encouragement and pledged mutual study support with Kess Bonewhisper.',
                scope: 'character',
                traits: ['empathetic', 'loyal'],
                note: '{pc} eased Kess Bonewhisper’s first-week doubts over camphor tea.',
                dmHook: 'Kess remembers this promise during Spirit-Mask Carving Night in Chapter 2.',
              },
            },
            {
              id: 'resp-kess-pebble',
              label: 'Praise Pebble’s alertness and ask Kess to teach you her clan’s bonekeeper rhythm-wards.',
              tone: 'Curious',
              reply:
                'Kess beams with sudden pride, tapping a crisp three-beat cadence on her carved staff. "Oh! Nobody here has asked about our savannah chants yet! Listen closely—the rhythm keeps beetles and bad omens off balance alike. You’ve got a good ear!"',
              setsFlag: 's1_bonded_kess',
              choice: {
                id: 's1_dorm_evening',
                value: 'kess-tradition',
                summary: 'Honored Kess Bonewhisper’s savannah bonekeeper heritage and learned her rhythm-ward cadence.',
                scope: 'character',
                traits: ['curious', 'respectful'],
                note: '{pc} showed genuine curiosity about Kess’s ancestral rhythm-wards.',
              },
            },
            {
              id: 'resp-kess-bathhouse',
              requiresFlag: 's1_dorm_bath_cleared',
              label: 'Remind her that she spotted the pried drain grate before anyone else—her sharp eyes protected the whole dorm.',
              tone: 'Encouraging',
              reply:
                'Kess blinks in surprise, then breaks into a wide grin. "Wait... I really did spot the red clay first, didn’t I? Maybe I’m cut out for field scholarship after all! Thank you—both for the bathhouse and for saying that."',
              setsFlag: 's1_bonded_kess',
              choice: {
                id: 's1_dorm_evening',
                value: 'kess-confidence',
                summary: 'Helped Kess Bonewhisper see her own observant courage after the East Bathhouse skirmish.',
                scope: 'character',
                traits: ['inspiring', 'observant'],
              },
            },
          ],
        },

        {
          id: 'vig-s1-amara',
          title: 'Dawn Drills & Reform with Amara Kofi',
          npcId: 'amara-kofi',
          npcName: 'Amara Kofi',
          npcRole: 'Ace Scholar & Drill Captain · Sunstorm Wardens',
          location: 'Spire Dormitory North Steps',
          setup:
            'Even at dusk, Amara radiates sunlit energy—sketching tactical footwork diagrams on a slate with one hand while sorting sign-up sheets for three different campus clubs with the other.',
          prompt:
            '"Hey—glad I caught you! My family has worn Sunstorm Warden sashes for four generations, and half the elders think tradition means never changing a single rule. Me? I want our cohort to honor the Collegium by making it braver and fairer. Are you in for my dawn study-and-sparring circle?"',
          responses: [
            {
              id: 'resp-amara-join',
              label: 'Sign on enthusiastically and trade ideas on how initiates can protect campus together.',
              tone: 'Spirited',
              reply:
                '"YES! That’s the fire I was hoping for!" Amara claps your shoulder with an infectious laugh. "Bring your sharpest notes at sunrise—we’re going to make every Sunstorm Warden exam look effortless, and we’ll be ready if Coach Mafika calls us into the Starday rings!"',
              setsFlag: 's1_bonded_amara',
              choice: {
                id: 's1_dorm_evening',
                value: 'amara-allies',
                summary: 'Joined Amara Kofi’s dawn study-and-sparring circle in Spire Dormitory.',
                scope: 'character',
                traits: ['spirited', 'steadfast'],
                note: '{pc} signed up for Amara Kofi’s sunrise Sunstorm Warden drills.',
                dmHook: 'Amara cheers loudly for the cohort during the Chapter 2 Starday Bouts.',
              },
            },
            {
              id: 'resp-amara-balance',
              label: 'Admire her drive, but gently tease her about remembering to rest before she burns out.',
              tone: 'Grounded',
              reply:
                'Amara freezes mid-sentence, then laughs ruefully and sets down two of her clipboards. "Fair hit! You sound just like Silken-Dawn Nyala. Alright—if I promise to take a real evening off once a week, will you still drill formations with me?"',
              setsFlag: 's1_bonded_amara',
              choice: {
                id: 's1_dorm_evening',
                value: 'amara-grounded',
                summary: 'Balanced Amara Kofi’s fierce ambition with grounded camaraderie.',
                scope: 'character',
                traits: ['wise', 'warm'],
              },
            },
            {
              id: 'resp-amara-barn-peace',
              requiresFlag: 's1_barn_peaceful',
              label: 'Bring up how your cohort cleared the Storage Barn without bloodshed—and ask what Sunstorm Wardens make of diplomacy.',
              tone: 'Thoughtful',
              reply:
                'Amara’s grin turns fiercely proud. "I heard about your Treaty of the Dried Fig! Half the old wardens blinked twice, and Coach Mafika laughed until tears ran down his cheeks. Protecting campus without hurting frightened little fey? THAT is the reform I want to champion!"',
              setsFlag: 's1_bonded_amara',
              choice: {
                id: 's1_dorm_evening',
                value: 'amara-reform',
                summary: 'Inspired Amara Kofi with the bloodless Storage Barn resolution.',
                scope: 'character',
                traits: ['diplomatic', 'principled'],
              },
            },
          ],
        },

        {
          id: 'vig-s1-zahir',
          title: 'Contraband Spice-Brew with Zahir Slypaw',
          npcId: 'zahir-slypaw',
          npcName: 'Zahir Slypaw',
          npcRole: 'Brilliant Slacker & Tinkerer · Cascade Weavers (Catfolk)',
          location: 'Spire Dormitory Window Cushion',
          setup:
            'Zahir lounges sideways across a sun-warmed windowsill, tail flicking lazily as a tiny clockwork copper kettle whistles softly beside an upside-down arcane textbook he clearly hasn’t opened since lunch.',
          prompt:
            '"Psst—pull up a cushion. Fresh cardamom-mint brew, strictly off the dining hall ledger. Everyone in Cascade Weavers acts like you have to stay awake for forty hours straight to grasp resonant lattices, when half the breakthroughs happen mid-nap! Tell me—are you rule-followers, or do you like clever shortcuts?"',
          responses: [
            {
              id: 'resp-zahir-banter',
              label: 'Accept a mug and trade clever arcane shortcuts—as long as nobody gets hurt.',
              tone: 'Playful',
              reply:
                'Zahir’s whiskers twitch in pure delight as he pours two steaming cups. "Aha! Sensible rebels—my favorite kind! Stick with me come mid-terms; I’ve got memory mnemonics that let you cram Cascade Weavers theory all night without feeling a shred of exhaustion."',
              setsFlag: 's1_bonded_zahir',
              choice: {
                id: 's1_dorm_evening',
                value: 'zahir-shortcuts',
                summary: 'Shared contraband cardamom tea and arcane shortcuts with Zahir Slypaw.',
                scope: 'character',
                traits: ['clever', 'playful'],
                note: '{pc} bonded with Zahir Slypaw over unconventional study tricks.',
              },
            },
            {
              id: 'resp-zahir-challenge',
              label: 'Test his boast by asking him to explain the glowing containment circle in the Storage Barn.',
              tone: 'Skeptical',
              reply:
                'Without even sitting up, Zahir sketches a flawless harmonic lattice in the air with one glowing claw. "Easy—third-tier acoustic dampener, tuned off-key so fey hate the overtone. See? Napping works! And if you want to test real engineering, wait till you see my cricket acoustics project."',
              setsFlag: 's1_bonded_zahir',
              choice: {
                id: 's1_dorm_evening',
                value: 'zahir-respect',
                summary: 'Challenged Zahir Slypaw’s laid-back boast and earned his sharp academic respect.',
                scope: 'character',
                traits: ['sharp', 'curious'],
              },
            },
            {
              id: 'resp-zahir-rumors',
              label: 'Ask if someone who naps in odd corners of campus has noticed anything strange after dark.',
              tone: 'Investigative',
              reply:
                'Zahir drops the theatrical laziness for a split second, his amber eyes sharpening. "Funny you ask. Last night I was snoozing in the banyan branches near the Tree-Stump Library and heard metal tapping *underground*—rhythmic, like chisels on limestone. Keep your ears up tomorrow, yeah?"',
              setsFlag: 's1_bonded_zahir',
              choice: {
                id: 's1_dorm_evening',
                value: 'zahir-lead',
                summary: 'Learned from Zahir Slypaw about rhythmic underground tapping beneath the Tree-Stump Library.',
                scope: 'character',
                traits: ['observant'],
              },
            },
          ],
        },

        {
          id: 'vig-s1-dario',
          title: 'Invisible Ink & Quiet Trust with Dario Cipher',
          npcId: 'dario-cipher',
          npcName: 'Dario Cipher',
          npcRole: 'Cryptographer · Verdant Canopy',
          location: 'Spire Dormitory Corner Reading Desk',
          setup:
            'Dario sits angled with his back to the stone wall, brushing pale alchemical ink across a leather notebook whose sentences fade to blank parchment seconds after he writes them.',
          prompt:
            '"Don’t lean over the page—bad habit where I come from," Dario says dryly, though there’s no real venom in his voice. "You’re the cohort who drew Lore-Keeper Tunde’s attention this morning. Where I grew up on the coast, trust was expensive. Give me one straight reason why people on this island aren’t all angle-players."',
          responses: [
            {
              id: 'resp-dario-respect-space',
              label: 'Step back respectfully without prying, and tell him trust is earned by actions, not speeches.',
              tone: 'Measured',
              reply:
                'Dario studies your face for a long beat, then the tension leaves his shoulders by half an inch. "Finally—someone who doesn’t try to hug strangers on day one. Keep proving your word in the open, and maybe I’ll show you how to brew forgetful ink when exams roll around."',
              setsFlag: 's1_bonded_dario',
              choice: {
                id: 's1_dorm_evening',
                value: 'dario-earned',
                summary: 'Earned Dario Cipher’s quiet respect by honoring his boundaries and speaking plainly.',
                scope: 'character',
                traits: ['measured', 'trustworthy'],
                note: '{pc} respected Dario Cipher’s guarded nature without pushing.',
                dmHook: 'Dario volunteers to watch the library cellar hatch in Chapter 3 if bonded.',
              },
            },
            {
              id: 'resp-dario-clues',
              label: 'Share what you’ve noticed about the red-clay tracks and ask a cryptographer’s eye for patterns.',
              tone: 'Analytical',
              reply:
                'Dario’s quill stops dead above the page. "Bathhouse drains, storage floors, and storm culverts? That’s not random vermin—that’s a mapped ingress network. Someone is probing campus response times. Come find me when you uncover a written clue; ciphers are my specialty."',
              setsFlag: 's1_bonded_dario',
              choice: {
                id: 's1_dorm_evening',
                value: 'dario-pattern',
                summary: 'Compared campus pest-pattern clues with cryptographer Dario Cipher.',
                scope: 'character',
                traits: ['analytical', 'vigilant'],
              },
            },
            {
              id: 'resp-dario-welcome',
              label: 'Tell him nobody in your cohort will pry into his past, and leave him a warm honey cake from the tray.',
              tone: 'Kind',
              reply:
                'Dario eyes the honey cake like it might be booby-trapped, then lets out a quiet, reluctant chuckle. "Alright. Point taken. Thanks—haven’t had decent river-honey pastries in months. Watch your flanks at tomorrow’s ceremony."',
              setsFlag: 's1_bonded_dario',
              choice: {
                id: 's1_dorm_evening',
                value: 'dario-kindness',
                summary: 'Softened Dario Cipher’s guard with unhurried kindness and zero pressure.',
                scope: 'character',
                traits: ['patient', 'kind'],
              },
            },
          ],
        },

        {
          id: 'vig-s1-nyala',
          title: 'Spiced Tea & Giggling Twins with Silken-Dawn Nyala',
          npcId: 'silken-dawn-nyala',
          npcName: 'Silken-Dawn Nyala',
          npcRole: 'Dreamweaver & Parent · Verdant Canopy (Weaver-Kin)',
          location: 'Spire Dormitory Central Rug',
          setup:
            'Draped in an exquisite hand-woven emerald shawl, Silken-Dawn Nyala balances a steaming clay teapot while two bright-eyed toddler twins—briefly sporting extra fuzzy spider-arms before giggling back into human form—stack wooden blocks around her knees.',
          prompt:
            '"Come sit, dears—your boots still have river dust on them!" Nyala laughs warmly, pouring cups for everyone. "Most initiates arrive thinking great magic only lives in grand towers. Balancing seminars with two shapeshifting toddlers teaches you fast that magic is how we care for one another every day. How has Sunbough treated your hearts so far?"',
          responses: [
            {
              id: 'resp-nyala-twins',
              label: 'Kneel down to build a wobbly block castle with the twins and offer to help babysit during her lectures.',
              tone: 'Warm',
              reply:
                'Both twins squeal in delight as the tower topples into soft cushions, and Nyala’s smile turns radiant. "Oh, bless your kind hearts! Any cohort patient enough to entertain my little weavers can handle any Verdant Canopy diplomat alive. Expect warm spiced tea outside your door before exams!"',
              setsFlag: 's1_bonded_nyala',
              choice: {
                id: 's1_dorm_evening',
                value: 'nyala-family',
                summary: 'Played with Silken-Dawn Nyala’s shapeshifting twins and offered to help during her seminars.',
                scope: 'character',
                traits: ['warm', 'generous'],
                note: '{pc} became a fast favorite of Silken-Dawn Nyala and her twins.',
              },
            },
            {
              id: 'resp-nyala-wisdom',
              label: 'Ask what drew an already accomplished weaver to start over as a first-year initiate.',
              tone: 'Respectful',
              reply:
                'Nyala smooths the emerald threads along her sleeve thoughtfully. "Because my children deserve a mother who never stopped learning—and because Verdant Canopy magic isn’t about prestige, it’s about binding communities tight enough to weather storms. Remember that when your own path gets steep."',
              setsFlag: 's1_bonded_nyala',
              choice: {
                id: 's1_dorm_evening',
                value: 'nyala-wisdom',
                summary: 'Listened to Silken-Dawn Nyala’s reflections on lifelong learning and community magic.',
                scope: 'character',
                traits: ['reflective', 'humble'],
              },
            },
            {
              id: 'resp-nyala-community-vow',
              requiresFlag: 's1_interview_community',
              label: 'Share the vow you made to Lore-Keeper Tunde about keeping ordinary folk at the heart of your magic.',
              tone: 'Heartfelt',
              reply:
                'Nyala sets her cup down and squeezes your hand warmly. "Then you are already Verdant Canopy in spirit, whatever Houses you choose! Hold onto that vow—Kafira and this campus both need scholars who remember why they cast."',
              setsFlag: 's1_bonded_nyala',
              choice: {
                id: 's1_dorm_evening',
                value: 'nyala-kindred',
                summary: 'Connected deeply with Silken-Dawn Nyala over shared devotion to community service.',
                scope: 'character',
                traits: ['compassionate'],
              },
            },
          ],
        },
      ],
      nextNodeId: 's1-campus-hub',
      nextLabel: 'Rest Up for the Introduction Ceremony',
    },

    's1-intro-ceremony-combat': {
      id: 's1-intro-ceremony-combat',
      type: 'combat',
      title: 'Introduction Ceremony on the Keyhole Dais',
      location: 'Sunbough Island · Keyhole Mosaic Dais',
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Rest overnight in Spire Dormitory before dressing for the morning Introduction Ceremony.',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.introCeremony),
      victoryFlag: 's1_ceremony_saved',
      noticesSeedOnVictoryId: 'seed-subterranean-chime',
      victoryNarration:
        'As Kurshkin’s prank falls apart and her last brass snare-chime goes spinning across the mosaic, the assembled faculty and Spire Dormitory initiates erupt into cheers! Kess, Amara, Zahir, Dario, and Silken-Dawn Nyala surge forward to clap your shoulders. Lore-Keeper Tunde Osei steps onto the sunburst mosaic, raises his carved staff, and formally welcomes your cohort as full initiates of the Sunbough Collegium—though his brow furrows deeply as he turns the dwarven-etched brass chime over in his palm. "These hash-marks match our oldest foundation tunnels," he murmurs. "Keep your eyes sharp next term, scholars."',
      allowPostCombatRecovery: true,
      nextNodeId: 's1-debrief',
    },

    's1-debrief': {
      id: 's1-debrief',
      type: 'debrief',
      title: 'Initiates of the Sunbough Collegium',
      location: 'Keyhole Mosaic Dais · Reception',
      baseSummary:
        'Your cohort weathered orientation week with grace, curiosity, and courage—completing your admission interview with Lore-Keeper Tunde Osei, tackling campus House perquisites, forging lasting friendships across Spire Dormitory, and saving the Introduction Ceremony from gremlin sabotage. Return to the Sunbough Campus Hub to mark your Perquisite Complete, advance your Academia studies, and prepare for First Term.',
      xpAward: 500,
      goldAwardPerPc: 12,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Next in Chapter 2 (First Term & The Starday Bouts): Escalating campus pest sightings draw your cohort into the Dining Hall Kitchen and Tree-Stump Library, leading up to Coach Mafika’s Starday construct sparring bouts, Spirit-Mask Carving Night with your remaining dormmates, and the First Masking Ceremony in Tireless Auditorium.',
    },
  },
};
