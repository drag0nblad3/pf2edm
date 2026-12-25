import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK2_ENCOUNTER_MAP } from './encountersBook2';
import { SUNBOUGH_BOOK2_MAPS, SUNBOUGH_MAPS } from './maps';

/**
 * Book 2, Chapter 1: The Learned One Returns (Levels 4 -> 5).
 * Session 4 of Canopy of a Thousand Voices.
 *
 * Features High Chronicler Sefu's 4-question speculative interview,
 * Silken-Dawn Nyala's introduction to the three Weaver-Kin seekers,
 * the Old Storeroom Wing (Clay-Kiln Annex) with Coil Spy discrepancy RP,
 * Mada's Wondrous Menagerie nonlethal recapture track & frog-kin lockpick clue,
 * and the Conversant Promotion Ceremony with all 9 Spire Dormitory peers.
 */
export const SUNBOUGH_SESSION_4_LEARNED_ONE: SessionModule = {
  id: 'sunbough-s4-learned-one',
  schemaVersion: 2,
  sessionNumber: 4,
  title: 'The Learned One Returns',
  subtitle: 'Book 2, Chapter 1 · Campus Mysteries & Conversant Elevation',
  golarionRegion: 'The Sunbough Collegium & Outer Ring · Kafira',
  levelRange: { min: 4, max: 5 },
  advancementXp: 1000,
  downtimeDays: 14,
  ventureCaptain: 'High Chronicler Sefu',
  summary:
    'Welcome back High Chronicler Sefu ("The Learned One") with a playful yet probing four-question oral examination, investigate serpentfolk infiltrators hiding beside Instructor Koride’s domed lab in the Old Storeroom Wing, trace Book 1’s Welcome Walk griffons back to Mada’s sabotaged menagerie, and celebrate your elevation to Conversant rank.',
  continuityNotes:
    'Directly continues from Book 1’s Attendant promotion and the emerald serpent-knot wax seal recovered from Maren Stonevein. Exposes active Coil Spies extracting caustic insect-acid next door to Instructor Koride’s laboratory, uncovers the halfling sun-chisel joinery stamp on the animated Wood Construct, and recovers a frog-kin extended lockpick pointing into Kafira’s canal underworld.',
  foreshadowingSeeds: [
    {
      id: 'seed-b2-caustic-acid',
      title: 'Caustic Insect-Acid Next to Koride’s Lab',
      hintText:
        'Disguised serpentfolk spies ran a secret workshop directly beside Instructor Koride’s locked domed laboratory, distilling neutralizing solvent for a strangely potent formic acid.',
      originSession: 4,
      status: 'seeded',
      triggerFlag: 's4_acid_lab_inspected',
    },
    {
      id: 'seed-b2-sun-chisel',
      title: 'Halfling Woodcarver’s Sun-Chisel Stamp',
      hintText:
        'The animated cedar construct inside the Old Storeroom Wing was assembled from newly carved joints stamped with a distinctive Kafira artisan’s sun-chisel mark.',
      originSession: 4,
      status: 'seeded',
      triggerFlag: 's4_wood_construct_defeated',
    },
    {
      id: 'seed-b2-frogkin-lockpick',
      title: 'Webbed-Hand Extended Brass Lockpick',
      hintText:
        'Dropped beside Mada’s pried-open griffon cages—proving the Welcome Walk attack was no accident, and tying campus sabotage to Kafira’s infamous frog-kin Marsh Queen.',
      originSession: 4,
      status: 'seeded',
      triggerFlag: 's4_lockpick_found',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s4-sefu-riddles',
      question:
        'High Chronicler Sefu tested your cohort with both sober ethics and whimsical riddles about talking canals and spirit-mask birds. Which of his four questions lingered in your mind after you left the arcade?',
      requiresFlag: 's4_sefu_impressed',
      priority: 14,
      dmNote: 'Pays off high Impression Points earned in Sefu’s oral examination.',
    },
    {
      id: 'refl-s4-koride-neighbor',
      question:
        'Serpentfolk spies risked infiltrating the heart of Sunbough Island just to set up an acid-neutralizing bench next door to Instructor Koride’s domed laboratory. Do you trust Koride to be candid about what she keeps behind those locked doors?',
      requiresFlag: 's4_acid_lab_inspected',
      priority: 12,
      dmNote: 'Foreshadows the Chapter 3 Ordeal of the Caustic Egg.',
    },
    {
      id: 'refl-s4-menagerie-mercy',
      question:
        'Mada arrived furious and suspicious of academy scholars, yet saw your cohort risk tooth, claw, and petrifying gaze to bring her beasts back alive. How does earning a skeptical citizen’s trust change how you will wear Conversant robes across Kafira?',
      requiresFlag: 's4_menagerie_nonlethal',
      priority: 10,
      dmNote: 'Reinforces Kafira civic diplomacy entering Chapter 2.',
    },
    {
      id: 'refl-s4-conversant-speech',
      question:
        'Standing beneath the banners as newly named Conversants—even with Zahir Slypaw heckling about mango tarts—what promise did your cohort make to the people of Kafira beyond the island bridges?',
      priority: 6,
      dmNote: 'Bridges Session 4 into Session 5’s Kafira Civic Board.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's4-vipers-parley',
      defaultTargetId: 's4-vipers-combat',
      targetNodeId: 's4-acid-lab-explore',
      requiresFlag: 's4_vipers_soothed',
      label: 'Soothe & Feed the Lab Vipers to Slip Past Without Bloodshed',
      xpReward: 60,
    },
  ],
  startNodeId: 's4-sefu-interview',
  authoredBy: 'builtin',
  createdAt: '2026-12-23T00:00:00.000Z',
  nodes: {
    // ── OPENING: HIGH CHRONICLER SEFU'S 4-QUESTION INTERVIEW ─────────────────

    's4-sefu-interview': {
      id: 's4-sefu-interview',
      type: 'conversation',
      title: 'Audience with the Learned One',
      location: 'Sunbough Collegium · Banyan Story-Court',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      npcId: 'elder-sefu',
      restAvailability: 'full',
      restReason: 'Opening of Book 2; your newly promoted Level 4 Attendants arrive rested and prepared.',
      introNarration:
        'Gold monsoon light filters through braided banyan leaves onto the courtyard mosaic where a silver-bearded Chroniclers’ Hearth elder sits cross-legged atop an embroidered story-mat, chuckling softly beside Lore-Keeper Tunde Osei. Rows of carved brass memory-beads clink gently along the sleeves of High Chronicler Sefu—known affectionately across Kafira as "the Learned One"—freshly returned from three years of diplomatic travels across the riverlands.\n\n"So!" Sefu’s dark eyes crinkle with bright curiosity as he pours five cups of spiced ginger tea. "These are the freshly minted Attendants who untangled the under-library tunnels, stared down hungry griffons on Welcome Walk, and—if Tunde’s letters tell true—uncovered an emerald serpent-knot seal pointing straight into our own city canals! Sit, sit! Before I entrust Kafira’s quiet troubles to your cohort, indulge an old Chronicler four questions: two grounded in law, and two carried on the monsoon wind."',
      startTurnId: 'turn-sefu-q1',
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-chapter1-hub',
      turns: {
        'turn-sefu-q1': {
          id: 'turn-sefu-q1',
          speakerName: 'High Chronicler Sefu ("The Learned One")',
          speakerRole: 'Elder Storyteller · Chroniclers’ Hearth',
          text: '"First, a practical question for scholars stepping beyond our island bridges: suppose a Kafira ward-captain cites an old guild bylaw to confiscate a healer’s herb-cart, while Sunbough charter says civic scholars shield public medicine. How do you step between steel and parchment?"',
          options: [
            {
              id: 'opt-sefu-q1-maren',
              label: '[Book 1 Callback] "We listened to Maren Stonevein before judging—we’d hear both sides, find who’s actually hurt, and broker a lawful compromise."',
              tone: 'Empathetic',
              requiresFlag: 's3_maren_surrendered',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's4_sefu_q1_pass',
              nextTurnId: 'turn-sefu-q2',
              outcomes: {
                criticalSuccess:
                  'Sefu taps his brass memory-beads in open delight, and Lore-Keeper Tunde beams beside him. "Bringing an estranged earth-shaper back to the light taught you the rarest lesson of all—that law serves living people, not bruised pride! Well answered!"',
                success:
                  'Sefu nods warmly. "Good instinct. A scholar who brings an enemy home alive knows that mediation takes steadier nerve than a drawn blade."',
                failure:
                  'Sefu smiles gently. "Mercy is noble, Attendant—just remember that ward-captains also need their authority respected if peace is to hold."',
              },
            },
            {
              id: 'opt-sefu-q1-society',
              label: '"Quote the precise civic charter clause allowing emergency medical escrow, keeping both the guild and the healer whole."',
              tone: 'Measured',
              skill: 'society',
              dc: 19,
              setsFlag: 's4_sefu_q1_pass',
              nextTurnId: 'turn-sefu-q2',
              outcomes: {
                criticalSuccess:
                  'Sefu raises both eyebrows in admiration. "Section Four of the Ring-Canal Accord! You actually read the footnotes—most third-years miss that entirely!"',
                success:
                  'Sefu dips his head approvingly. "Knowing civic procedure saves more lives than fireballs ever could."',
                failure:
                  'Sefu chuckles warmly. "Close—though citing the wrong dockside tariff might earn you a stern lecture from Kafira’s harbor clerks!"',
              },
            },
            {
              id: 'opt-sefu-q1-firm',
              label: '"Stand beside the healer until a magistrate arrives—Sunbough wears its masks so vulnerable neighbors never stand alone."',
              tone: 'Principled',
              skill: 'intimidation',
              dc: 19,
              setsFlag: 's4_sefu_q1_pass',
              nextTurnId: 'turn-sefu-q2',
              outcomes: {
                criticalSuccess:
                  'Sefu laughs softly, pleased by your spine. "Sunstorm Warden steel wrapped in civic restraint—sometimes calm presence is the finest shield."',
                success:
                  'Sefu nods thoughtfully. "Courage matters—so long as you know when to lower your stance once the magistrate speaks."',
                failure:
                  'Sefu wags a teacup playfully. "Careful not to turn a paperwork dispute into a canal-bridge brawl, young Attendants!"',
              },
            },
            {
              id: 'opt-sefu-q1-medicine',
              label: '"Verify the healer’s tinctures on the spot—prove publicly they are life-saving fever remedies so the captain has cover to stand down."',
              tone: 'Practical',
              skill: 'medicine',
              dc: 18,
              setsFlag: 's4_sefu_q1_pass',
              nextTurnId: 'turn-sefu-q2',
              outcomes: {
                criticalSuccess:
                  'Sefu nods with bright approval. "Giving an official an honorable reason to yield is the quietest triumph in Kafira! The Verdant Canopy taught you well."',
                success:
                  'Sefu smiles warmly. "Sound evidence cools tempers faster than rhetoric ever could."',
                failure:
                  'Sefu chuckles kindly. "Sensible—though some ward-captains care less about fever-root than about who stamped the permit!"',
              },
            },
            {
              id: 'opt-sefu-q1-deception',
              label: '"Invite the ward-captain to share spiced tea while reviewing the guild’s old parchment—giving the healer quiet time to deliver their herbs."',
              tone: 'Clever',
              skill: 'deception',
              dc: 19,
              setsFlag: 's4_sefu_q1_pass',
              nextTurnId: 'turn-sefu-q2',
              outcomes: {
                criticalSuccess:
                  'Sefu laughs softly into his beard, tapping two brass beads together. "Hah! A harmless kindness wrapped in hospitality—Zahir Slypaw would applaud that maneuver!"',
                success:
                  'Sefu’s eyes twinkle. "A little gentle misdirection in service of mercy has saved many a canal-market afternoon."',
                failure:
                  'Sefu winks knowingly. "Clever—just make sure the captain doesn’t spot the cart rolling past your shoulder mid-sip!"',
              },
            },
          ],
        },

        'turn-sefu-q2': {
          id: 'turn-sefu-q2',
          speakerName: 'High Chronicler Sefu ("The Learned One")',
          speakerRole: 'Elder Storyteller · Chroniclers’ Hearth',
          text: '"Now let the wind lift our boots off the cobblestones! Suppose the turquoise ring-canals of Kafira woke up tomorrow morning speaking in chorus, refusing to let a single ferry cross unless the passengers paid toll in true stories rather than silver. What story would your cohort pay?"',
          options: [
            {
              id: 'opt-sefu-q2-tale',
              label: 'Weave a rhythmic tale of your Spire Dormitory peers banding together on Welcome Walk—giving every friend a stanza.',
              tone: 'Storyteller',
              skill: 'performance',
              dc: 19,
              setsFlag: 's4_sefu_q2_pass',
              nextTurnId: 'turn-sefu-q3',
              outcomes: {
                criticalSuccess:
                  'Even Lore-Keeper Tunde applauds softly as Sefu laughs with pure joy. "Ah! A river always loves a story where many tributaries meet! You will shine at Tall Tails when Kafira calls upon your voices."',
                success:
                  'Sefu claps his hands once, eyes twinkling. "Generous and vivid—the canals would carry your boat all the way to the harbor for free!"',
                failure:
                  'Sefu chuckles kindly. "A fine start, though never hurry the ending when a river is listening!"',
              },
            },
            {
              id: 'opt-sefu-q2-nature',
              label: '"Offer the canals the song of the glowing underground spring we preserved beneath the Tree-Stump Library."',
              tone: 'Poetic',
              skill: 'nature',
              dc: 18,
              setsFlag: 's4_sefu_q2_pass',
              nextTurnId: 'turn-sefu-q3',
              outcomes: {
                criticalSuccess:
                  'Sefu closes his eyes for a smiling heartbeat. "Water remembers water—reminding the canals of the pure spring beneath our roots is true Monsoon Scribe wisdom!"',
                success:
                  'Sefu nods with warm approval. "A respectful tribute to the waters that feed our island."',
                failure:
                  'Sefu grins. "A sweet thought, though Kafira’s canals are notorious gossips—they might ask for juicier details!"',
              },
            },
            {
              id: 'opt-sefu-q2-craft',
              label: '"Tell the secret tale of the mason who first cut the sluice-gates—honoring the hands that shaped the canals."',
              tone: 'Scholarly',
              skill: 'crafting',
              dc: 19,
              setsFlag: 's4_sefu_q2_pass',
              nextTurnId: 'turn-sefu-q3',
              outcomes: {
                criticalSuccess:
                  'Sefu beams widely. "Never forget the builders! Chroniclers’ Hearth remembers every chisel-stroke alongside every spell."',
                success:
                  'Sefu nods appreciatively. "The stonework would surely creak open with pride at that tale."',
                failure:
                  'Sefu smiles gently. "Practical—though a living river might still demand a twist of wonder before lifting its chain!"',
              },
            },
            {
              id: 'opt-sefu-q2-arcana',
              label: '"Recite the mythic tale of the First Sun-Mask—how magic stayed free only because its keepers shared it with the whole city."',
              tone: 'Reverent',
              skill: 'arcana',
              dc: 19,
              setsFlag: 's4_sefu_q2_pass',
              nextTurnId: 'turn-sefu-q3',
              outcomes: {
                criticalSuccess:
                  'Sefu bows his head warmly as Lore-Keeper Tunde murmurs agreement. "The city and the Collegium are twin banks of the same river—that story opens every sluice-gate in Kafira!"',
                success:
                  'Sefu nods with deep satisfaction. "A timeless truth that even waking water would honor."',
                failure:
                  'Sefu chuckles warmly. "A grand lesson—just remember to add a splash of humor so the canals don’t doze off!"',
              },
            },
            {
              id: 'opt-sefu-q2-trickster',
              label: '"Spin a tall tale of a cheeky mud-frog who out-bargained the monsoon until the rain paid toll in lotus petals."',
              tone: 'Playful',
              skill: 'deception',
              dc: 18,
              setsFlag: 's4_sefu_q2_pass',
              nextTurnId: 'turn-sefu-q3',
              outcomes: {
                criticalSuccess:
                  'Sefu bursts out laughing, slapping his knee! "Oh, the Tall Tails pavilion is going to adore you! The canals would wave your ferry through just to hear the encore!"',
                success:
                  'Sefu grins brightly. "Playful wit always pays double toll on Kafira’s waters."',
                failure:
                  'Sefu chuckles softly. "A fun twist—though a sharp-eared canal might catch you making up the frog’s genealogy on the spot!"',
              },
            },
          ],
        },

        'turn-sefu-q3': {
          id: 'turn-sefu-q3',
          speakerName: 'High Chronicler Sefu ("The Learned One")',
          speakerRole: 'Elder Storyteller · Chroniclers’ Hearth',
          text: '"Third—back to harder ground. Imagine you discover a fellow scholar secretly experimenting with dangerous, caustic insect-alchemy behind locked doors, convinced their discovery will one day save lives. Do you expose them immediately, confront them privately, or offer to help make their work safe?"',
          options: [
            {
              id: 'opt-sefu-q3-sense',
              label: '[Sense Motive] Watch Sefu’s and Tunde’s eyes closely—is this hypothetical actually about a colleague on campus?',
              topicTag: 'Sense Motive',
              skill: 'perception',
              dc: 19,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's4_sensed_koride_worry',
              outcomes: {
                criticalSuccess:
                  'A fleeting glance passes between Sefu and Tunde toward the terracotta dome of Instructor Koride’s eastern wing! This is no idle riddle—Sefu already worries that Koride’s passionate insect research may have drawn dangerous attention.',
                success:
                  'Sefu’s cheerful mask softens for half a breath; he is genuinely gauging whether your cohort can handle a delicate faculty secret with wisdom rather than panic.',
                failure:
                  'Sefu’s expression remains unreadable behind the curling steam of his ginger tea.',
              },
            },
            {
              id: 'opt-sefu-q3-confront',
              label: '"Confront them face-to-face first—give them a chance to bring their work into the light before secrecy turns into tragedy."',
              tone: 'Candid',
              skill: 'diplomacy',
              dc: 19,
              setsFlag: 's4_sefu_q3_pass',
              nextTurnId: 'turn-sefu-q4',
              outcomes: {
                criticalSuccess:
                  'Sefu exhales a quiet, grateful sigh. "Wisdom! Fear drives secrets deeper underground, while honest fellowship gives pride a bridge back to safety."',
                success:
                  'Sefu nods seriously. "A fair and humane answer—hold to that standard when secrets surface closer to home."',
                failure:
                  'Sefu tilts his head thoughtfully. "Commendable trust—just be ready if pride makes them slam the door anyway."',
              },
            },
            {
              id: 'opt-sefu-q3-arcana',
              label: '"Assess the actual containment wards first—verify whether the danger is immediate before choosing counsel or intervention."',
              tone: 'Analytical',
              skill: 'arcana',
              dc: 19,
              setsFlag: 's4_sefu_q3_pass',
              nextTurnId: 'turn-sefu-q4',
              outcomes: {
                criticalSuccess:
                  'Sefu grins sharply. "Evidence before accusation! Cascade Weavers and Chroniclers alike salute a calm diagnostic eye."',
                success:
                  'Sefu nods cleanly. "Measuring true risk before acting keeps everyone safer."',
                failure:
                  'Sefu chuckles. "Just don’t spend so long measuring the wards that the flask boils over!"',
              },
            },
            {
              id: 'opt-sefu-q3-help',
              label: '"Offer to partner with them on safer neutralizing formulas—shared eyes catch mistakes pride hides."',
              tone: 'Collaborative',
              skill: 'crafting',
              dc: 19,
              setsFlag: 's4_sefu_q3_pass',
              nextTurnId: 'turn-sefu-q4',
              outcomes: {
                criticalSuccess:
                  'Sefu leans forward, genuinely moved. "That is the very marrow of Sunbough scholarship—we do not banish brilliance, we surround it with fellowship!"',
                success:
                  'Sefu nods approvingly. "Offering a helping hand often disarms defensiveness faster than a reprimand."',
                failure:
                  'Sefu smiles gently. "Generous—just be careful a stubborn researcher doesn’t hide the sharpest flasks while you’re helping!"',
              },
            },
            {
              id: 'opt-sefu-q3-council',
              label: '"Inform the Council of Five Houses promptly—when caustic hazards threaten dormitories, accountability outranks privacy."',
              tone: 'Firm',
              skill: 'society',
              dc: 18,
              setsFlag: 's4_sefu_q3_pass',
              nextTurnId: 'turn-sefu-q4',
              outcomes: {
                criticalSuccess:
                  'Lore-Keeper Tunde nods soberly and Sefu taps his teacup in respect. "Hard honesty takes spine. A scholar who protects the whole campus even when it feels uncomfortable earns the Council’s trust."',
                success:
                  'Sefu nods thoughtfully. "Clear boundaries keep well-meaning experiments from becoming campus disasters."',
                failure:
                  'Sefu murmurs softly. "Fair—though remember that swift censure can sometimes drive a frightened scholar to bolt."',
              },
            },
          ],
        },

        'turn-sefu-q4': {
          id: 'turn-sefu-q4',
          speakerName: 'High Chronicler Sefu ("The Learned One")',
          speakerRole: 'Elder Storyteller · Chroniclers’ Hearth',
          text: '"And fourth—one last gust of fancy! Suppose a mischievous storm-bird swoops through your dorm window tonight, steals your cherished spirit mask, and weaves it into a nest atop the highest white dome on campus. How do you answer the thief?"',
          options: [
            {
              id: 'opt-sefu-q4-trade',
              label: '"Climb up with bright woven ribbons and dried fruit to bargain—never destroy a nest when you can trade for your mask!"',
              tone: 'Playful',
              skill: 'nature',
              dc: 18,
              setsFlag: 's4_sefu_q4_pass',
              nextTurnId: 'turn-sefu-assignment',
              outcomes: {
                criticalSuccess:
                  'Sefu throws back his head and laughs loud enough to startle perched sunbirds from the banyan branches! "Hah!! Now THAT is a Conversant in the making—turning a theft into a neighborly exchange!"',
                success:
                  'Sefu smiles broadly. "Clever and gentle—any creature in Kafira would strike a bargain with you."',
                failure:
                  'Sefu chuckles. "Careful—a storm-bird might demand mango tarts before parting with shiny cedar!"',
              },
            },
            {
              id: 'opt-sefu-q4-carve',
              label: '"Let the chicks hatch safely in the old mask and carve a wiser one—the spirit lives in the scholar, not just the wood."',
              tone: 'Philosophical',
              skill: 'occultism',
              dc: 19,
              setsFlag: 's4_sefu_q4_pass',
              nextTurnId: 'turn-sefu-assignment',
              outcomes: {
                criticalSuccess:
                  'Silence falls under the banyan arcade before Sefu bows deeply—a rare honor from a senior elder. "Eight millennia of Sunbough philosophy spoken in one breath. Keep that heart, Attendants."',
                success:
                  'Sefu nods with quiet respect. "Detachment paired with compassion—a rare balance."',
                failure:
                  'Sefu winks warmly. "Very noble—though I suspect you’d still miss the first mask you carved beside your peers!"',
              },
            },
            {
              id: 'opt-sefu-q4-climb',
              label: '"Race Torin Skyflame to the dome spire, snatch the mask back mid-glide, and leave the bird a shiny copper button!"',
              tone: 'Daring',
              skill: 'acrobatics',
              dc: 19,
              setsFlag: 's4_sefu_q4_pass',
              nextTurnId: 'turn-sefu-assignment',
              outcomes: {
                criticalSuccess:
                  'Sefu chuckles until tears glint at his eyes. "Poor Coach Mafika would turn grey watching you and Torin race across the dome tiles—but what a story it would make!"',
                success:
                  'Sefu grins brightly. "Bold, nimble, and fair-minded—I like your cohort’s energy!"',
                failure:
                  'Sefu laughs softly. "Just make sure someone casts Feather Fall before you dive off the dome!"',
              },
            },
            {
              id: 'opt-sefu-q4-song',
              label: '"Stand beneath the white dome and sing a call-and-response melody until the storm-bird invites us up as honored guests."',
              tone: 'Musical',
              skill: 'performance',
              dc: 18,
              setsFlag: 's4_sefu_q4_pass',
              nextTurnId: 'turn-sefu-assignment',
              outcomes: {
                criticalSuccess:
                  'Sefu’s face lights up with sheer delight! "Ha! Turning a rooftop robbery into a campus duet—Chroniclers’ Hearth would etch that verse onto the banyan arch!"',
                success:
                  'Sefu nods with a broad smile. "Storm-birds adore vanity and melody alike; you’d have your mask back by tea time."',
                failure:
                  'Sefu chuckles warmly. "Mind the high notes—storm-birds are notoriously harsh music critics!"',
              },
            },
            {
              id: 'opt-sefu-q4-swap',
              label: '"Wait for dusk, slip a woven cedar decoy beneath its wing, and leave a saucer of mango slices as polite rooftop rent."',
              tone: 'Sly',
              skill: 'stealth',
              dc: 19,
              setsFlag: 's4_sefu_q4_pass',
              nextTurnId: 'turn-sefu-assignment',
              outcomes: {
                criticalSuccess:
                  'Sefu laughs quietly, shaking his head in admiration. "Deft hands and a courteous farewell gift—not a single feather ruffled, and everyone sleeps happy!"',
                success:
                  'Sefu grins warmly. "Subtle, practical, and considerate of the chicks."',
                failure:
                  'Sefu chuckles. "Just hope a storm-bird sleeps deeper than Coach Mafika’s guard hounds!"',
              },
            },
          ],
        },

        'turn-sefu-assignment': {
          id: 'turn-sefu-assignment',
          speakerName: 'High Chronicler Sefu ("The Learned One")',
          speakerRole: 'Elder Storyteller · Chroniclers’ Hearth',
          text: 'Sefu presses a small carved jade storyteller’s token into your cohort’s palm. "Splendid conversation! Now let us put your sharp eyes to work on two puzzling threads before we elevate you to Conversant rank:\n\nFirst, three newly arrived Weaver-Kin seekers are waiting outside our **Old Storeroom Wing**—right next to Instructor Koride’s domed lab—after hearing odd scraping and hiss-whispered voices inside a hall supposed to stand empty. Ask **Silken-Dawn Nyala** for an introduction; she knows the seekers well.\n\nSecond, Lore-Keeper Tunde traced the starving griffons that attacked Welcome Walk back to **Mada’s Wondrous Menagerie** in Kafira’s outer ring. Mada is fiercely proud and currently furious at the Collegium—smooth her feathers and find out who really opened her cages!"',
          options: [
            {
              id: 'opt-sefu-ask-koride',
              label: '[Follow-Up] "Your third riddle mentioned caustic insect-alchemy—should we warn Instructor Koride before entering the Storeroom Wing next door?"',
              tone: 'Perceptive',
              requiresFlag: 's4_sensed_koride_worry',
              stayOnTurn: true,
              setsFlag: 's4_sefu_koride_warning',
              outcomes: {
                success:
                  'Sefu exchanges a brief, quiet glance with Tunde before answering gently: "Koride is brilliant, proud, and fiercely protective of her insect research. Gather plain facts from the Storeroom Wing first—bringing solid proof will serve both her and the Collegium far better than rumors."',
              },
            },
            {
              id: 'opt-sefu-ask-mada',
              label: '[Follow-Up] "Why is Mada already furious with the Collegium? Did someone accuse her of sending those griffons?"',
              tone: 'Inquisitive',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Lore-Keeper Tunde sighs softly. "Canal-market gossip travels faster than monsoon rain. Three bazaar clerks blamed her enclosures before anyone checked her padlocks. Treat her as a wronged neighbor, not a suspect."',
              },
            },
            {
              id: 'opt-sefu-accept',
              label: 'Accept Sefu’s jade curio and set out to investigate both the Old Storeroom Wing and Mada’s Menagerie.',
              tone: 'Ready',
              setsFlag: 's4_sefu_impressed',
              concludesConversation: true,
              choice: {
                id: 's4_sefu_impression',
                value: 'accepted',
                summary: 'Completed High Chronicler Sefu’s four-question oral examination and accepted both Book 2 opening commissions.',
                traits: ['curious', 'civic'],
              },
              outcomes: {
                success:
                  'High Chronicler Sefu waves you warmly toward the sunlit courtyard paths. "Trust your wits, watch for half-truths, and report back when both threads meet—Conversant robes await!"',
              },
            },
          ],
        },
      },
    },

    // ── CHAPTER 1 HUB ────────────────────────────────────────────────────────

    's4-chapter1-hub': {
      id: 's4-chapter1-hub',
      type: 'hub',
      title: 'Chapter 1 · Two Threads of the Monsoon Wind',
      location: 'Sunbough Collegium & Kafira Outer Ring',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'full',
      restReason: 'Between campus and city assignments, your cohort can rest freely in Spire Dormitory.',
      narration:
        'Breezes sweep off the turquoise ring-canals as Attendants hurry across the bridges between Sunbough Island and Kafira’s bustling outer wards. Two urgent mysteries stand between your cohort and formal elevation to **Conversant** rank: the strange noises inside the **Old Storeroom Wing** beside Instructor Koride’s domed lab, and the furious proprietor of **Mada’s Wondrous Menagerie**, whose stolen griffons crashed Book 1’s Welcome Walk.',
      maxTimeSegments: 2,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 180,
      climaxNodeId: 's4-conversant-ceremony',
      climaxLabel: 'Attend the Conversant Promotion Ceremony',
      leads: [
        {
          id: 'lead-s4-storeroom',
          title: 'Investigate the Old Storeroom Wing (Clay-Kiln Annex)',
          location: 'Sunbough Island · Old Storeroom Wing',
          category: 'Investigation',
          description:
            'Meet the three Weaver-Kin seekers outside Instructor Koride’s domed lab, face animated terracotta sentinels, interrogate disguised Coil Spies, and uncover the hidden acid workshop.',
          targetNodeId: 's4-storeroom-courtyard',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s4-menagerie',
          title: 'Visit Mada’s Wondrous Menagerie in Kafira’s Outer Ring',
          location: 'Kafira Outer Ring · Mada’s Menagerie',
          category: 'Conversation',
          description:
            'Win over temperamental beast-keeper Mada, recapture sabotaged exotic beasts nonlethally, and inspect the pried-open griffon cages for clues.',
          targetNodeId: 's4-mada-parley',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
        aspectRatio: '18 / 24',
        startXPct: 50,
        startYPct: 40,
        ambientHint: 'Speak with Silken-Dawn Nyala or Lore-Keeper Tunde, or head directly to either Chapter 1 investigation.',
        markers: [
          {
            id: 'mk-s4-nyala',
            label: 'Consult Silken-Dawn Nyala',
            subtitle: 'Weaver-Kin Seeker Introduction',
            kind: 'conversation',
            xPct: 46,
            yPct: 37,
            npcId: 'silken-dawn-nyala',
            npcName: 'Silken-Dawn Nyala',
            npcRole: 'Dreamweaver & Parent · Verdant Canopy',
            inlineDialogue: {
              greeting:
                'Silken-Dawn Nyala adjusts a bright indigo scarf while balancing two freshly baked honey buns for her twins. "Oh, good—Sefu sent you! Three newly arrived Weaver-Kin seekers—**Vela, Koro, and Sani**—have been waiting near the Old Storeroom Wing since dawn, passionately debating causality while strange noises rattle behind the clay walls. Mention my name and offer them tea; they’re shy around loud strangers, but razor-sharp observers once they warm up!"',
              options: [
                {
                  id: 'inl-nyala-seekers',
                  label: 'Ask Nyala what kind of clues Vela, Koro, and Sani might have noticed outside the Storeroom Wing.',
                  stayOnTurn: true,
                  setsFlag: 's4_nyala_intro',
                  outcomes: {
                    success:
                      'Nyala lowers her voice thoughtfully. "Vela told me two unfamiliar ‘students’ slipped into the old wing carrying heavy glass carboys before sunrise—and never came back out! Also, watch the terracotta scholar-statues beside Instructor Koride’s stairs; their eyes looked freshly painted."',
                  },
                },
                {
                  id: 'inl-nyala-twins',
                  label: 'Ask how her spider-shifting twins are adjusting to your second year on campus.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Nyala laughs warmly. "They’ve started weaving miniature replicas of your cohort’s spirit masks between the balcony rails! You’ve earned lifelong fans in Spire Dormitory."',
                  },
                },
                {
                  id: 'inl-nyala-koride',
                  label: '[Society] Ask Nyala whether Instructor Koride has seemed more secretive than usual beside that domed lab.',
                  skill: 'society',
                  dc: 18,
                  stayOnTurn: true,
                  setsFlag: 's4_nyala_koride_gossip',
                  outcomes: {
                    success:
                      'Nyala tucks a loose strand of hair behind her ear: "Between us, Koride refused three Verdant Canopy tea invitations this fortnight and ordered double lead-glass shutters from the canal glaziers. Brilliant woman, terrible at asking for help."',
                    failure:
                      'Nyala shrugs gently: "Koride always buries herself in her specimens before monsoon season—nothing strange on the surface."',
                  },
                },
                {
                  id: 'inl-nyala-sefu',
                  label: 'Ask Nyala what it really means to earn High Chronicler Sefu’s Conversant trust.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Nyala smiles fondly: "Sefu rarely cares whether you memorize every theorem. He watches whether Kafira’s neighbors feel safer—and more heard—after you walk through their doors."',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s4-tunde',
            label: 'Compare Notes with Lore-Keeper Tunde Osei',
            subtitle: 'Book 1 Emerald Seal & Mada Briefing',
            kind: 'conversation',
            xPct: 54,
            yPct: 42,
            npcId: 'mentor-tunde-osei',
            npcName: 'Lore-Keeper Tunde Osei',
            npcRole: 'Primary Faculty Mentor · Verdant Canopy',
            inlineDialogue: {
              greeting:
                'Lore-Keeper Tunde Osei holds up a rubbing of the emerald serpent-knot wax seal from Book 1. "Whatever crept out of Kafira’s canal wards to manipulate Maren Stonevein hasn’t stopped. If you visit **Mada’s Wondrous Menagerie**, start with sincere respect—she raised those griffons from chicks, and hearing they nearly died on Welcome Walk broke her heart more than her ledger."',
              options: [
                {
                  id: 'inl-tunde-mada-tip',
                  label: 'Ask Tunde for advice on calming Mada’s temper before stepping into her yard.',
                  stayOnTurn: true,
                  setsFlag: 's4_tunde_mada_tip',
                  outcomes: {
                    success:
                      '"Lead with empathy for the animals—tell her our healers tended the Welcome Walk griffons gently and want to return them safely," Tunde advises warmly. "That single truth will lower her guard immediately."',
                  },
                },
                {
                  id: 'inl-tunde-peers',
                  label: 'Ask how your nine Spire Dormitory classmates are faring in their second-year House tracks.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Tunde beams proudly: "Zahir nearly set the spice pantry alight baking welcome tarts, Kess is mapping every canal sluice for Cascade Weavers, and Amara and Dario have been helping patrol the outer bridges—they’re all cheering for your Conversant sash!"',
                  },
                },
                {
                  id: 'inl-tunde-seal',
                  label: '[Arcana/Society] Compare Book 1’s emerald serpent-knot wax seal against Kafira’s merchant guild marks.',
                  skill: 'society',
                  dc: 19,
                  stayOnTurn: true,
                  setsFlag: 's4_tunde_seal_compared',
                  outcomes: {
                    success:
                      'Holding the rubbing to the sunlight, you notice faint mineral mica mixed into the green wax—a binder imported exclusively by Kafira’s eastern-ring estates and illicit marsh fences!',
                    failure:
                      'No legitimate guild in Kafira claims the serpent-knot emblem—whoever stamps it operates strictly in the shadows.',
                  },
                },
                {
                  id: 'inl-tunde-sense',
                  label: '[Sense Motive] Watch Tunde’s shoulders when he mentions Instructor Koride’s wing—is he hiding a deeper worry?',
                  skill: 'perception',
                  dc: 19,
                  isSecret: true,
                  checkAction: 'sense-motive',
                  stayOnTurn: true,
                  setsFlag: 's4_tunde_worry_read',
                  outcomes: {
                    criticalSuccess:
                      'Tunde’s calm voice drops half a register: "I vouched for Koride’s research grant two years ago. If something inside her dome drew Maren’s unseen patrons onto Sunbough Island... promise me you’ll bring the truth to Sefu and me before panic spreads."',
                    success:
                      'You sense Tunde feels personally protective of both his students and his fellow faculty—he wants solid proof before confronting anyone.',
                    failure:
                      'Tunde’s warm mentorship hides whatever private anxieties weigh on the Council of Five Houses.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s4-storeroom',
            label: 'Old Storeroom Wing (Clay-Kiln Annex)',
            subtitle: 'Investigate Campus Infiltrators',
            kind: 'hub_lead',
            xPct: 58,
            yPct: 35,
            hubLeadId: 'lead-s4-storeroom',
            targetNodeId: 's4-storeroom-courtyard',
          },
          {
            id: 'mk-s4-menagerie',
            label: 'Mada’s Wondrous Menagerie',
            subtitle: 'Outer Ring · Trace the Griffons',
            kind: 'hub_lead',
            xPct: 72,
            yPct: 52,
            hubLeadId: 'lead-s4-menagerie',
            targetNodeId: 's4-mada-parley',
          },
          {
            id: 'mk-s4-ceremony',
            label: 'Conversant Promotion Ceremony',
            subtitle: 'Unlocks After Both Investigations',
            kind: 'climax',
            xPct: 50,
            yPct: 48,
            targetNodeId: 's4-conversant-ceremony',
          },
        ],
      },
    },

    // ── BRANCH A: OLD STOREROOM WING (CLAY-KILN ANNEX) ───────────────────────

    's4-storeroom-courtyard': {
      id: 's4-storeroom-courtyard',
      type: 'exploration',
      title: 'The Three Weaver-Kin Seekers & Terracotta Plaza',
      location: 'Sunbough Collegium · Old Storeroom Courtyard',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
      restAvailability: 'short_only',
      narration:
        'Warm brick pavers stretch across a palm-bordered plaza between two contrasting buildings: to the east rises Instructor Koride’s locked terracotta-domed laboratory behind wide stone stairs and twin flaming braziers; to the west squats the older six-room stone Storeroom Wing. Near the botanical planter beds, three newly arrived Weaver-Kin seekers—**Vela, Koro, and Sani**—speak in animated whispers while eying two eerily motionless red-clay scholar statues flanking the stairs.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Greet the three Weaver-Kin seekers or inspect the terracotta statues before approaching the Storeroom entrance.',
      hotspots: [
        {
          id: 'hs-s4-statues-ward',
          label: 'Inspect the Terracotta Statues Beside the Twin Braziers',
          description:
            'Look closely at the wet red glaze and fresh sigil lines scratched along the bases of the courtyard statues.',
          skill: 'arcana',
          dc: 19,
          timeMinutes: 10,
          setFlagOnSuccess: 's4_statue_flaw_spotted',
          outcomes: {
            criticalSuccess:
              'Aha! Someone hastily overwrote the courtyard’s benign welcome-wards with an aggressive guardian trigger—leaving brittle hairline kiln cracks along their knees! Blunt strikes and flanking cues from the seekers will shatter their stance quickly.',
            success:
              'You spot fresh amber chalk dust around both pedestals—these statues are primed to animate the instant anyone steps toward the Storeroom door.',
            failure:
              'They look like ordinary, sun-baked Collegium lawn sculptures—until the left one’s clay fingers twitch!',
          },
        },
        {
          id: 'hs-s4-koride-dome',
          label: 'Examine the Locked Doors of Instructor Koride’s Domed Lab',
          description:
            'Check the heavy brass seal on the east dome steps without trespassing.',
          skill: 'perception',
          dc: 19,
          timeMinutes: 5,
          setFlagOnSuccess: 's4_koride_door_noted',
          outcomes: {
            success:
              'A faint, sharp scent like crushed citrus and formic vinegar drifts beneath Koride’s locked bronze doors—and tiny corroded pits stipple the outer hinge bolts.',
            failure:
              'The domed laboratory stands tightly shuttered, its brass lock gleaming untouched in the noon heat.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
        aspectRatio: '27 / 18',
        startXPct: 56,
        startYPct: 82,
        ambientHint: 'Twin braziers crackle beside Koride’s dome stairs while the three Weaver-Kin seekers beckon near the southwest planters.',
        markers: [
          {
            id: 'mk-s4-seekers',
            label: 'Speak with Vela, Koro & Sani',
            subtitle: 'Newly Arrived Weaver-Kin Seekers',
            kind: 'conversation',
            xPct: 38,
            yPct: 84,
            npcName: 'Vela, Koro & Sani',
            npcRole: 'Visiting Weaver-Kin Seekers',
            inlineDialogue: {
              greeting:
                'Vela tilts her head politely as Koro and Sani step smoothly beside her. "Greetings, Attendants! We were debating whether a locked door causes curiosity, or whether curiosity invents the lock—when two oddly stiff scholars slipped through that western archway carrying glass flasks and muttered in a language that sounded like dry reeds hissing!"',
              options: [
                {
                  id: 'inl-seekers-nyala',
                  requiresFlag: 's4_nyala_intro',
                  label: '[Nyala’s Intro] Share Silken-Dawn Nyala’s warm greetings and ask them to spot openings if the statues wake up.',
                  stayOnTurn: true,
                  setsFlag: 's4_seekers_heed_advice',
                  outcomes: {
                    success:
                      'All three seekers brighten immediately! "Auntie Nyala sent you? Then you are friends indeed!" Sani grins, tapping her temple. "If those clay sentinels stir, listen for our calls—we’ll watch their blind spots from the planter ledge!"',
                  },
                },
                {
                  id: 'inl-seekers-causality',
                  label: 'Join their causality debate briefly to put the shy seekers at ease.',
                  skill: 'diplomacy',
                  dc: 18,
                  stayOnTurn: true,
                  setsFlag: 's4_seekers_heed_advice',
                  outcomes: {
                    success:
                      'Koro laughs softly, visibly relaxing. "A balanced thesis! Stay sharp near those braziers—we’ll call out flanking angles if the courtyard guardians animate!"',
                    failure:
                      'Vela nods politely, though they remain cautious near the planters as the statues begin to rumble.',
                  },
                },
                {
                  id: 'inl-seekers-language',
                  label: '[Society/Arcana] Ask Vela and Sani to imitate the hissing cadence they heard behind the brick arch.',
                  skill: 'society',
                  dc: 18,
                  stayOnTurn: true,
                  setsFlag: 's4_seekers_speech_id',
                  outcomes: {
                    success:
                      'Vela clicks her tongue softly in rhythmic sibilants—unmistakably Aklo-inflected serpentfolk dialect! The intruders inside aren’t unruly undergraduates at all.',
                    failure:
                      'Koro tries to mimic the whisper, though it only sounds like dry banyan leaves scraping over stone.',
                  },
                },
                {
                  id: 'inl-seekers-shelter',
                  label: 'Promise to escort them safely to the Spire tea pavilion once the courtyard is secured.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Sani bows gracefully: "Such courtesy! We’ll stay right behind the brick planters and watch your backs while you inspect the wing."',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s4-statues',
            label: 'Examine Terracotta Statues',
            kind: 'skill_check',
            xPct: 68,
            yPct: 62,
            hotspotId: 'hs-s4-statues-ward',
          },
          {
            id: 'mk-s4-koride',
            label: 'Koride’s Domed Lab Steps',
            kind: 'skill_check',
            xPct: 70,
            yPct: 44,
            hotspotId: 'hs-s4-koride-dome',
          },
          {
            id: 'mk-s4-enter-annex',
            label: 'Step Toward the Storeroom Door',
            kind: 'exit',
            xPct: 36,
            yPct: 68,
            targetNodeId: 's4-terracotta-combat',
          },
        ],
      },
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-terracotta-combat',
      nextLabel: 'Approach the Old Storeroom Archway',
    },

    's4-terracotta-combat': {
      id: 's4-terracotta-combat',
      type: 'combat',
      title: 'Terracotta Guardians of the Clay-Kiln Annex',
      location: 'Old Storeroom Courtyard',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.terracottaSentinels),
      victoryFlag: 's4_terracotta_cleared',
      victoryNarration:
        'With a resonant chime of cracking red clay, both animated terracotta sentinels slump motionless beside the twin braziers. Vela, Koro, and Sani rush over to applaud your teamwork—and point urgently toward the shadowed open doorway of the Old Storeroom Wing where hurried footsteps just echoed inside!',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-coil-spy-parley',
    },

    's4-coil-spy-parley': {
      id: 's4-coil-spy-parley',
      type: 'conversation',
      title: 'Discrepancies in the Urn Hall',
      location: 'Old Storeroom Wing · Entry & Amphora Chamber',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
      restAvailability: 'short_only',
      introNarration:
        'Stepping past a freshly tripped serpent-rune chalk line on the threshold, you enter a cool stone storeroom lined with tall earthenware amphorae. Two neatly robed "Attendants" wearing mismatched Cascade Weaver and Sunstorm Warden sashes lean casually against the jars, holding blank slates. The taller one offers a stiff, overly wide smile: "Oh! Fellow initiates—just cataloging old pottery for... uh, Professor Tunde’s Tuesday lecture! Nothing to see past this room, move along."',
      startTurnId: 'turn-spy-quiz',
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-coil-spy-combat',
      turns: {
        'turn-spy-quiz': {
          id: 'turn-spy-quiz',
          speakerName: '"Student" Sissra & Partner',
          speakerRole: 'Suspiciously Stiff Campus Archivists',
          text: '"Honestly, these old jars are dreadfully dull. You wouldn’t want to ruin your nice shoes checking the lumber room or the north pantry—Master Koride locked those weeks ago anyway. Run along back to Spire Dormitory!"',
          isTopicHub: true,
          hubPrompt: 'Spot discrepancies in their cover story to expose the infiltrators and rob them of surprise!',
          options: [
            {
              id: 'opt-spy-title',
              label: '[Discrepancy 1] "Professor Tunde? Every real student knows he’s Lore-Keeper Tunde Osei—and he never holds Tuesday pottery labs!"',
              tone: 'Sharp',
              skill: 'society',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's4_spy_discrepancy_1',
              outcomes: {
                criticalSuccess:
                  'Both "students" blink sideways—literally sideways, a translucent nictitating membrane flashing across yellow-flecked eyes! Their posture stiffens in panicked alarm.',
                success:
                  'The shorter one elbows their partner sharply: "Ah—we meant *Lore-Keeper* Tunde, of course! Transfer students mix up titles!" Their bluff is already crumbling.',
                failure:
                  'The taller one waves smoothly: "Informal shorthand, friend—don’t be pedantic."',
              },
            },
            {
              id: 'opt-spy-sash',
              label: '[Discrepancy 2] Point out their blank chalk slates, mismatched House sashes, and the faint scent of formic acid on their cuffs.',
              tone: 'Observant',
              skill: 'perception',
              dc: 19,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's4_spy_discrepancy_2',
              outcomes: {
                criticalSuccess:
                  'Bullseye! Beneath their collar illusions you spot shimmering emerald scales and hidden curved daggers—these are **Serpentfolk Coil Spies**, the very agents behind Book 1’s emerald serpent-knot seal!',
                success:
                  'Their slates haven’t a single stroke of chalk, and their knuckles smell sharply of acid-neutralizing lime. They’re stalling to hide something deeper in the wing!',
                failure:
                  'They shift smoothly behind an amphora stack, keeping their sleeves tucked out of sight.',
              },
            },
            {
              id: 'opt-spy-maren',
              label: '[Book 1 Clue] Mention the emerald serpent-knot wax seal from Maren Stonevein’s tunnels and watch them flinch.',
              tone: 'Blunt',
              requiresFlag: 's3_letter_handed_tunde',
              skill: 'intimidation',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's4_spy_discrepancy_3',
              outcomes: {
                criticalSuccess:
                  'The shorter spy gasps in genuine shock, hissing softly in Sakvroth before clapping a hand over his mouth! "You’re the ones who ruined our dwarven diversion!" Their disguise magic wavers visibly.',
                success:
                  'Both figures freeze at the mention of Maren’s seal, hands inching beneath their robes.',
                failure:
                  'They force brittle laughs. "Serpent knots? Sounds like dorm ghost stories to me."',
              },
            },
            {
              id: 'opt-spy-arcana-glimmer',
              label: '[Discrepancy 3 · Arcana] Study the faint magical shimmer rippling around their throats and wrists—their robes don’t crease when they breathe.',
              tone: 'Analytical',
              skill: 'arcana',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's4_spy_illusion_spotted',
              outcomes: {
                criticalSuccess:
                  'Classic *Illusory Disguise* layered over lithe reptilian frames! You even trace the thin counter-weave shimmering along their jawlines—they won’t catch your cohort flat-footed!',
                success:
                  'Their student sashes blur slightly whenever they shift weight—definitely illusion magic hiding non-human silhouettes.',
                failure:
                  'The dim storeroom lantern-light makes it hard to separate illusion-glimmer from pottery glaze.',
              },
            },
            {
              id: 'opt-spy-bluff-lime',
              label: '[Deception] Play along: "Oh good, you’re the extra crew! We brought fresh neutralizing lime for the back workshop—where did you stack the carboys?"',
              tone: 'Sly',
              skill: 'deception',
              dc: 19,
              stayOnTurn: true,
              setsFlag: 's4_spy_tricked',
              outcomes: {
                criticalSuccess:
                  'The shorter infiltrator blurts out before thinking: "Behind the cedar construct in the north—!" His partner elbows him savagely in the ribs, too late! You just learned the layout of the entire annex!',
                success:
                  'Their startled glance straight toward the western timber door gives away both the ambush construct and the hidden lab beyond!',
                failure:
                  'The taller spy narrows his eyes coldly: "We didn’t order any lime, initiate. Who sent you?"',
              },
            },
            {
              id: 'opt-spy-unmask',
              label: 'Drop the pretense and demand they drop their disguises in the name of the Sunbough Collegium!',
              nextTurnId: 'turn-spy-reveal',
              outcomes: {
                success:
                  'A cold, wet hiss echoes off the earthenware jars as shimmering illusion magic peels away from both intruders!',
              },
            },
          ],
        },

        'turn-spy-reveal': {
          id: 'turn-spy-reveal',
          speakerName: 'Unmasked Coil Spies',
          speakerRole: 'Serpentfolk Infiltrators',
          text: 'Illusory student robes melt like smoke, revealing lithe, emerald-scaled serpentfolk clutching curved venom blades! "Too clever for mere Attendants!" the leader hisses. "The Mirror-Tongue will have the Caustic Egg—and you’ll never leave this annex alive!"',
          options: [
            {
              id: 'opt-spy-demand-surrender',
              label: '"Drop the curved blades and surrender under Sunbough charter—your cover is blown and the courtyard is watched!"',
              tone: 'Principled',
              skill: 'intimidation',
              dc: 19,
              concludesConversation: true,
              setsFlag: 's4_spies_unmasked',
              outcomes: {
                criticalSuccess:
                  'The younger spy falters half a step, rattled by your commanding presence—letting your cohort seize the opening beat of the clash!',
                success:
                  'Though they refuse to surrender, your sharp command keeps them hesitant as steel is drawn.',
                failure:
                  'The leader sneers coldly and flicks venom across her blade as both spies lunge!',
              },
            },
            {
              id: 'opt-spy-callout-tactics',
              label: 'Call out their flanking angles and hidden poison sheaths to your cohort before the first blade swings!',
              tone: 'Tactical',
              concludesConversation: true,
              setsFlag: 's4_spies_unmasked',
              outcomes: {
                success:
                  'Your cohort fans out cleanly between the amphora pillars as the Coil Spies hiss and strike!',
              },
            },
            {
              id: 'opt-spy-fight',
              label: 'Draw steel and spells—stop the Coil Spies before they escape!',
              concludesConversation: true,
              setsFlag: 's4_spies_unmasked',
              outcomes: {
                success:
                  'Amphorae shatter as the serpentfolk Coil Spies lunge between the stone pillars!',
              },
            },
          ],
        },
      },
    },

    's4-coil-spy-combat': {
      id: 's4-coil-spy-combat',
      type: 'combat',
      title: 'Unmasked Coil Spies in the Urn Hall',
      location: 'Old Storeroom Wing · Amphora Chamber',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.storeroomCoilSpies),
      victoryFlag: 's4_spies_defeated',
      victoryNarration:
        'Both Coil Spies drop beside the shattered pottery, spilling forged Sunbough passes and an emerald serpent-knot wax stamp identical to the seal from Book 1! Through the western timber-room doorway comes a sudden, jarring groan of freshly planed cedar planks pulling themselves upright into a towering wooden shape!',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-wood-construct-combat',
    },

    's4-wood-construct-combat': {
      id: 's4-wood-construct-combat',
      type: 'combat',
      title: 'Timber Vault Wood Construct',
      location: 'Old Storeroom Wing · Lumber Storage',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.woodConstruct),
      victoryFlag: 's4_wood_construct_defeated',
      noticesSeedOnVictoryId: 'seed-b2-sun-chisel',
      victoryNarration:
        'Splintered cedar joints clatter across the stone tiles. Turning over the construct’s chest plate, you spot a crisp craftsman’s stamp—a miniature sunburst crossed by a woodcarver’s chisel—proving a Kafira artisan unwittingly carved these limbs! Beyond the northern doorway lies a quiet vestibule where two coiled serpents guard a dead serpentfolk assistant and a humming alchemical workshop.',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-vipers-parley',
    },

    's4-vipers-parley': {
      id: 's4-vipers-parley',
      type: 'conversation',
      title: 'Sentinels of the North Vestibule',
      location: 'Old Storeroom Wing · North Vestibule',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
      restAvailability: 'short_only',
      introNarration:
        'Inside the tiled northern vestibule lies the lifeless body of a young serpentfolk alchemist—felled not by blades, but by a dark caustic burn across his apron—while his two loyal guardian serpents, a magnificent hooded Emperor Cobra and a thick Giant Viper, sway protectively in front of the open workshop door. They hiss not in bloodlust, but in frightened grief beside their fallen keeper.',
      startTurnId: 'turn-vipers-approach',
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-vipers-combat',
      turns: {
        'turn-vipers-approach': {
          id: 'turn-vipers-approach',
          speakerName: 'Guardian Emperor Cobra & Giant Viper',
          speakerRole: 'Grieving Alchemist’s Serpents',
          text: 'The Emperor Cobra spreads its iridescent hood wide, rattling a slow warning across the stone tiles as the Giant Viper curls tightly beside the workshop workbench.',
          options: [
            {
              id: 'opt-vipers-feed',
              label: '[Peaceful Bypass] Toss dried rations from your pack and hum a low Monsoon Scribe calming cadence to reassure the frightened snakes.',
              tone: 'Compassionate',
              skill: 'nature',
              dc: 18,
              setsFlag: 's4_vipers_soothed',
              nextTurnId: 'turn-vipers-outcome',
              outcomes: {
                criticalSuccess:
                  'The Emperor Cobra lowers its hood completely, flicking its tongue gently toward the offered meat before coiling peacefully into a warm sunbeam by the east wall. Both serpents allow you full access to the workshop without a single strike!',
                success:
                  'Slowly, cautiously, both snakes accept the rations and glide aside into the shaded alcove—letting your cohort pass safely into the hidden lab.',
                failure:
                  'Startled by the sudden motion, the Emperor Cobra strikes at the air with a furious hiss—no truce will hold today!',
              },
            },
            {
              id: 'opt-vipers-music',
              label: '[Peaceful Bypass · Performance] Play a slow, swaying river-reed cadence matching Kafira’s snake-charmer lullabies.',
              tone: 'Musical',
              skill: 'performance',
              dc: 18,
              setsFlag: 's4_vipers_soothed',
              nextTurnId: 'turn-vipers-outcome',
              outcomes: {
                criticalSuccess:
                  'Both serpents sway gently in time with your warm rhythm, lowering their hoods completely and curling peacefully beside the sun-warmed arch!',
                success:
                  'The steady cadence eases their panic, letting your cohort step past cleanly into the lab.',
                failure:
                  'A sharp sour note rattles off the stone tiles—both serpents snap upright in alarm!',
              },
            },
            {
              id: 'opt-vipers-smoke',
              label: '[Peaceful Bypass · Medicine] Burn a pinch of calming mint and sweet-basil from a healer’s kit to clear the stinging acid fumes upsetting them.',
              tone: 'Gentle',
              skill: 'medicine',
              dc: 18,
              setsFlag: 's4_vipers_soothed',
              nextTurnId: 'turn-vipers-outcome',
              outcomes: {
                criticalSuccess:
                  'As cool herbal vapor clears the bitter formic sting from the flagstones, both snakes sigh softly and retreat to a dry blanket beside the doorway!',
                success:
                  'The soothing herbs settle their irritated tongues enough for your cohort to slip quietly past.',
                failure:
                  'A stray spark from the tinderbox startles the Giant Viper into lunging forward!',
              },
            },
            {
              id: 'opt-vipers-stealth',
              label: '[Peaceful Bypass · Stealth] Hug the cool western alcove while keeping low, giving the grieving serpents respectful berth around their fallen keeper.',
              tone: 'Cautious',
              skill: 'stealth',
              dc: 19,
              setsFlag: 's4_vipers_soothed',
              nextTurnId: 'turn-vipers-outcome',
              outcomes: {
                success:
                  'Moving silently along the shaded tiles, your cohort slips cleanly past both coils without provoking a strike.',
                failure:
                  'A pebble clicks beneath a boot heel—the Emperor Cobra whips its hood toward your flank!',
              },
            },
            {
              id: 'opt-vipers-clear',
              label: 'Raise your shields and clear the venomous guardians by force.',
              tone: 'Direct',
              nextTurnId: 'turn-vipers-outcome',
              outcomes: {
                success:
                  'Both serpents coil tightly and lunge across the flagstones!',
              },
            },
          ],
        },

        'turn-vipers-outcome': {
          id: 'turn-vipers-outcome',
          speakerName: 'North Vestibule',
          speakerRole: 'Threshold of the Secret Lab',
          text: 'The air beyond the doorway stings your nostrils with sharp formic acid and powdered chalk lime.',
          options: [
            {
              id: 'opt-vipers-check-satchel',
              label: '[Perception] Glance swiftly at the acid-stained satchel beside the fallen keeper before stepping past.',
              topicTag: 'Lab Clue',
              skill: 'perception',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's4_keeper_satchel_checked',
              outcomes: {
                success:
                  'A glass-stoppered bottle of neutralizing lime-milk sits intact beside a wax-sealed note reading: *"Do not touch the egg until the lime solvent stabilizes!"*',
                failure:
                  'Acid splashes have eaten straight through the outer leather flap, leaving the contents blurred.',
              },
            },
            {
              id: 'opt-vipers-wrap-cloth',
              label: 'Tie damp silk scarves over your noses against the stinging acid vapors, then enter the northern chamber.',
              tone: 'Cautious',
              concludesConversation: true,
              outcomes: {
                success:
                  'Shielded from the worst of the formic sting, you step carefully into the hidden experimentation workshop.',
              },
            },
            {
              id: 'opt-vipers-proceed',
              label: 'Move directly forward into the northern chamber.',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'You step past the vestibule toward the hidden experimentation benches.',
              },
            },
          ],
        },
      },
    },

    's4-vipers-combat': {
      id: 's4-vipers-combat',
      type: 'combat',
      title: 'Guardians of the Hidden Acid Lab',
      location: 'Old Storeroom Wing · North Vestibule',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.sanctumVipers),
      victoryFlag: 's4_vipers_defeated',
      victoryNarration:
        'With both guardian serpents subdued, the northern workshop stands open—its timber tables crowded with glass retorts, sculpting chisels, and smoking amber vials.',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-acid-lab-explore',
    },

    's4-acid-lab-explore': {
      id: 's4-acid-lab-explore',
      type: 'exploration',
      title: 'The Secret Acid & Sculpting Workshop',
      location: 'Old Storeroom Wing · Northwest Lab (A7)',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
      restAvailability: 'short_only',
      narration:
        'Long wooden workbenches line the northwest room, cluttered with clay sculpting tools, cedar shavings matching the Wood Construct, and glass carboys brimming with pale emerald solvent. A crude chalk diagram pinned to the shared eastern wall sketches the floor plan of **Instructor Koride’s** adjacent domed laboratory—with a glowing orb circled in red ink!',
      allowExplorationActivityPick: false,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Analyze the caustic acid samples and inspect the shared wall diagram pointing toward Koride’s lab.',
      hotspots: [
        {
          id: 'hs-s4-acid-bench',
          label: 'Analyze the Formic Acid & Neutralizing Solvent Bench',
          description:
            'Identify what the murdered serpentfolk assistant was brewing—and what killed him.',
          skill: 'crafting',
          dc: 19,
          timeMinutes: 10,
          setFlagOnSuccess: 's4_acid_lab_inspected',
          noticesSeedId: 'seed-b2-caustic-acid',
          lootFound: {
            name: 'Acid-Neutralizing Solvent Flasks (2) & Spy Dossier',
            gpValue: 40,
            description: 'Proof that the serpentfolk were trying to neutralize a hyper-caustic insect artifact kept inside Koride’s dome.',
          },
          outcomes: {
            criticalSuccess:
              'Brilliant deduction! The serpentfolk spies were brewing lime-alkali neutralizing solvent specifically to handle an ultra-corrosive insect-carapace artifact next door—and a botched batch killed their own assistant! Worse, excess runoff flasks are labeled for smuggling through Kafira’s canals.',
            success:
              'You bottle two vials of safe neutralizing solvent and confirm the spies were preparing to break into Instructor Koride’s domed lab for a caustic relic.',
            failure:
              'Even without full chemical formulas, the red-circled sketch of Koride’s domed lab and the smoking glass retorts tell a chilling story.',
          },
        },
        {
          id: 'hs-s4-sculpting-notes',
          label: 'Check the Delivery Receipt Under the Sculpting Tools',
          description:
            'Read the half-smudged bill of lading tucked beneath a set of woodcarving gouges.',
          skill: 'society',
          dc: 18,
          timeMinutes: 5,
          setFlagOnSuccess: 's4_storeroom_cleared',
          outcomes: {
            success:
              'The receipt notes custom wooden limbs ordered under a Kafira municipal clerk’s seal—connecting the Storeroom spies directly to someone inside city hall!',
            failure:
              'Most of the ink dissolved in stray acid drops, though a municipal wax fragment remains intact for High Chronicler Sefu to examine.',
          },
        },
      ],
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-chapter1-hub',
      nextLabel: 'Seal the Storeroom Wing & Return to Campus Hub',
    },

    // ── BRANCH B: MADA'S WONDROUS MENAGERIE ──────────────────────────────────

    's4-mada-parley': {
      id: 's4-mada-parley',
      type: 'conversation',
      title: 'Confronting Mada at the Wondrous Menagerie',
      location: 'Kafira Outer Ring · Mada’s Wondrous Menagerie',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
      restAvailability: 'short_only',
      introNarration:
        'A painted wooden archway framed by woven reed wind-chimes marks **Mada’s Wondrous Menagerie**, Kafira’s famous exotic beast market. Behind the counter stands Mada herself—a sharp-eyed, bronze-bangled beast-handler currently hammering a splintered cage door back onto its hinges. The moment she spots your Sunbough spirit masks, her hammer freezes.\n\n"Sunbough scholars!" Mada snaps, folding her arms tightly. "Come to lecture me about keeping highland griffons, have you?! Three of my finest hand-reared birds vanished in the night, someone popped half my outer latches while my back was turned, and half the bazaar is whispering my yard isn’t safe!"',
      startTurnId: 'turn-mada-greeting',
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-menagerie-hub',
      turns: {
        'turn-mada-greeting': {
          id: 'turn-mada-greeting',
          speakerName: 'Mada',
          speakerRole: 'Proprietor · Mada’s Wondrous Menagerie',
          text: '"Speak quickly—I have restless big cats pacing behind that fence and zero patience for ivory-tower scolding!"',
          options: [
            {
              id: 'opt-mada-empathy',
              label: '[Tunde’s Advice] "We didn’t come to scold—our healers tended your griffons safely after Welcome Walk, and we want to catch whoever sabotaged your cages!"',
              tone: 'Empathetic',
              requiresFlag: 's4_tunde_mada_tip',
              skill: 'diplomacy',
              dc: 15,
              setsFlag: 's4_mada_calmed',
              nextTurnId: 'turn-mada-crisis',
              outcomes: {
                criticalSuccess:
                  'Mada’s fierce scowl melts instantly into startled relief. "Alive?! My chicks are alive?! Bless the river—forgive my bark, Attendants! Come behind the counter fast; I just heard the tiger latch snap!"',
                success:
                  'Mada exhales sharply, lowering her hammer. "Alright—if you treated my birds gently, you’re better than half the city’s busybodies. Listen closely..."',
                failure:
                  'Mada grunts suspiciously, though she steps aside from the back gate. "Prove it with actions, not pretty campus speeches."',
              },
            },
            {
              id: 'opt-mada-diplomacy',
              label: '"We’re sorry for the rumors hurting your shop—let us examine the pried latches and help secure your animals safely."',
              tone: 'Respectful',
              skill: 'diplomacy',
              dc: 19,
              setsFlag: 's4_mada_calmed',
              nextTurnId: 'turn-mada-crisis',
              outcomes: {
                criticalSuccess:
                  'Mada blinks, visibly softened. "A polite scholar? Now I’ve seen everything! Grab my calming incense from the shed—someone unlocked the yard pens ten minutes ago!"',
                success:
                  'Mada nods briskly. "Fair enough—don’t kill a single beast back there if you want my thanks!"',
                failure:
                  'Mada scoffs dryly: "Save the apologies until my tigers are back behind bars!"',
              },
            },
            {
              id: 'opt-mada-nature',
              label: 'Listen to the distress calls rising behind the fence and identify every agitated species by ear.',
              tone: 'Professional',
              skill: 'nature',
              dc: 18,
              setsFlag: 's4_mada_calmed',
              nextTurnId: 'turn-mada-crisis',
              outcomes: {
                criticalSuccess:
                  'Mada stares in sudden professional admiration. "You heard the basilisk’s throat-click AND the elephant birds’ panic flutter over the street noise?! Come on—I need hands like yours right now!"',
                success:
                  'Mada’s eyes widen slightly. "At least the Collegium sent people who actually know beasts. Follow me!"',
                failure:
                  'Before you can finish naming the calls, a deafening tiger roar shakes the wooden fence behind the shop!',
              },
            },
            {
              id: 'opt-mada-sense-motive',
              label: '[Sense Motive] Study Mada’s frantic hammering and red-rimmed eyes—is she hiding negligence, or genuinely terrified for her creatures?',
              topicTag: 'Sense Motive',
              skill: 'perception',
              dc: 18,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's4_mada_sensed_truth',
              outcomes: {
                criticalSuccess:
                  'Zero negligence—Mada’s workbench holds hand-mixed nutritional tonics and a freshly scratched bronze padlock picked cleanly from the outside! She’s exhausted from guarding her animals sleeplessly for two nights.',
                success:
                  'Her anger is pure protective fear for her beasts, not guilt; someone deliberately targeted her enclosures.',
                failure:
                  'Between her rapid hammering and the howling yard behind her, it’s tough to read her temper.',
              },
            },
            {
              id: 'opt-mada-inspect-lock',
              label: '[Crafting/Thievery] Point out the crisp scratch-marks on the broken hinge beside her—proving professional burglary rather than careless upkeep.',
              tone: 'Observant',
              skill: 'crafting',
              dc: 18,
              setsFlag: 's4_mada_calmed',
              nextTurnId: 'turn-mada-crisis',
              outcomes: {
                criticalSuccess:
                  'Mada freezes, staring at the brass scratches you just highlighted. "I KNEW IT!! Not a single clerk from city hall bothered looking at the tumblers! Come behind the counter—I need eyes like yours right now!"',
                success:
                  'Mada exhales sharply, shoulders dropping an inch. "Finally, someone who looks at facts instead of gossip. Follow me!"',
                failure:
                  'Mada waves her hammer impatiently: "Save the locksmith lecture—my tigers are about to tear the fence down!"',
              },
            },
          ],
        },

        'turn-mada-crisis': {
          id: 'turn-mada-crisis',
          speakerName: 'Mada',
          speakerRole: 'Proprietor · Mada’s Wondrous Menagerie',
          text: 'CRACK! A loud snap of iron echoes from the sandy menagerie yard behind the awning, followed by a chorus of roars, frantic squawks, and a blue flash of static lightning! Mada grabs a brass ring of keys: "Someone’s sabotaging my yard RIGHT NOW! Please—subdue my tigers, calm my Golden Elephant Birds before they snap their rare plumes, watch out for the basilisk (my **mirror buckler and preserved basilisk blood** are inside the eastern shed!), and stop my storm-beast from bolting into the bazaar! Bring them back alive and I’ll tell you everything about the griffon thief!"',
          options: [
            {
              id: 'opt-mada-ask-hazards',
              label: '[Quick Question] "Which creature is closest to the street gate, and do any of them have soothing triggers we can use?"',
              tone: 'Tactical',
              stayOnTurn: true,
              setsFlag: 's4_mada_animal_tips',
              outcomes: {
                success:
                  'Mada rattles her key ring fast: "Grain calms the Elephant Birds instantly, avert your eyes and flash the east shed’s bronze mirror at the basilisk, and keep the storm-beast away from the southern street lane!"',
              },
            },
            {
              id: 'opt-mada-rush-yard',
              label: 'Vault into the sandy Menagerie Yard and promise to subdue every creature nonlethally!',
              tone: 'Heroic',
              setsFlag: 's4_nonlethal_pledge',
              concludesConversation: true,
              outcomes: {
                success:
                  'You burst through the back gate into the sunlit circular enclosures of Mada’s Wondrous Menagerie!',
              },
            },
            {
              id: 'opt-mada-guard-gate',
              label: 'Have Mada bolt the front street archway to protect bazaar shoppers while your cohort sweeps the pens!',
              tone: 'Protective',
              setsFlag: 's4_nonlethal_pledge',
              concludesConversation: true,
              outcomes: {
                success:
                  'Mada slams the cedar street bolt home with grateful precision as your cohort charges into the sandy enclosures!',
              },
            },
          ],
        },
      },
    },

    's4-menagerie-hub': {
      id: 's4-menagerie-hub',
      type: 'hub',
      title: 'Mada’s Wondrous Menagerie Yard',
      location: 'Kafira Outer Ring · Menagerie Enclosures',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
      restAvailability: 'short_only',
      narration:
        'Seven circular timber-barred enclosures and three red-tiled keeper sheds ring the curving sandy lanes of Mada’s yard. Sabotaged latches swing open across four zones: snarling **Tigers** pace the northwest pen, panicked **Golden Elephant Birds** flutter in the north-center pens, a heavy-scaled **Basilisk** lumbers out of the east enclosure, and a crackling **Storm-Beast** charges near the southeast shed!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 4,
      segmentMinutes: 20,
      climaxNodeId: 's4-mada-debrief',
      climaxLabel: 'Report Back to Mada at the Front Gate',
      leads: [
        {
          id: 'lead-lot-tigers',
          title: 'Northwest Enclosure · Subdue the Escaped Tigers',
          location: 'Mada’s Menagerie · NW Pen',
          category: 'Optional Combat',
          description:
            'Corral two panicked savannah tigers nonlethally before they leap the timber perimeter fence.',
          targetNodeId: 's4-tigers-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-lot-birds',
          title: 'Central Pens · Calm the Golden Elephant Birds & Inspect Griffon Latches',
          location: 'Mada’s Menagerie · Central Pens',
          category: 'Investigation',
          description:
            'Soothe the rare golden-plumed birds before they injure themselves and examine the sabotaged south-center griffon cages.',
          targetNodeId: 's4-elephant-birds-explore',
          timeCostSegments: 1,
        },
        {
          id: 'lead-lot-basilisk',
          title: 'East Enclosure · Grab the Mirror Buckler & Contain the Basilisk',
          location: 'Mada’s Menagerie · East Pen & Shed',
          category: 'Investigation',
          description:
            'Retrieve Mada’s anti-petrification kit from the keeper shed and herd the basilisk safely back into its pen.',
          targetNodeId: 's4-basilisk-prep',
          timeCostSegments: 1,
        },
        {
          id: 'lead-lot-storm',
          title: 'Southeast Enclosure · Subdue the Rampaging Storm-Beast',
          location: 'Mada’s Menagerie · SE Pen',
          category: 'Optional Combat',
          description:
            'Stop the crackling storm-charged beast and frantic elephant bird from bolting out the south lane.',
          targetNodeId: 's4-storm-beast-combat',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
        aspectRatio: '30 / 20',
        startXPct: 56,
        startYPct: 92,
        ambientHint: 'Secure all four enclosures—and inspect the sabotaged south-center griffon cages for the culprit’s dropped tool!',
        markers: [
          {
            id: 'mk-lot-tigers',
            label: 'NW Tiger Enclosure',
            subtitle: 'Moderate 4 · Nonlethal Recapture',
            kind: 'hub_lead',
            xPct: 18,
            yPct: 26,
            hubLeadId: 'lead-lot-tigers',
            targetNodeId: 's4-tigers-combat',
          },
          {
            id: 'mk-lot-birds',
            label: 'North-Center Elephant Birds & Griffon Clues',
            subtitle: 'Skill Challenge & Lockpick Investigation',
            kind: 'hub_lead',
            xPct: 52,
            yPct: 26,
            hubLeadId: 'lead-lot-birds',
            targetNodeId: 's4-elephant-birds-explore',
          },
          {
            id: 'mk-lot-basilisk',
            label: 'East Basilisk Pen & Keeper Shed',
            subtitle: 'Low 4 · Mirror Buckler Prep',
            kind: 'hub_lead',
            xPct: 80,
            yPct: 42,
            hubLeadId: 'lead-lot-basilisk',
            targetNodeId: 's4-basilisk-prep',
          },
          {
            id: 'mk-lot-storm',
            label: 'SE Storm-Beast Pen',
            subtitle: 'Moderate 4 · Final Recapture',
            kind: 'hub_lead',
            xPct: 82,
            yPct: 78,
            hubLeadId: 'lead-lot-storm',
            targetNodeId: 's4-storm-beast-combat',
          },
          {
            id: 'mk-lot-mada-done',
            label: 'Report Back to Mada',
            subtitle: 'Complete Menagerie Investigation',
            kind: 'climax',
            xPct: 56,
            yPct: 86,
            targetNodeId: 's4-mada-debrief',
          },
        ],
      },
    },

    's4-tigers-combat': {
      id: 's4-tigers-combat',
      type: 'combat',
      title: 'Escaped Menagerie Tigers',
      location: 'Mada’s Menagerie · Northwest Enclosure',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.menagerieTigers),
      victoryFlag: 's4_tigers_secured',
      victoryNarration:
        'Using measured flats of blades, calming wards, and sturdy rope loops, your cohort guides both dazed tigers safely back beside their watering trough and drops the heavy timber bar across the gate!',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-menagerie-hub',
    },

    's4-elephant-birds-explore': {
      id: 's4-elephant-birds-explore',
      type: 'exploration',
      title: 'Golden Elephant Birds & The Sabotaged Griffon Pens',
      location: 'Mada’s Menagerie · Central Enclosures',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
      restAvailability: 'short_only',
      narration:
        'In the twin north-center pens, three towering Golden Elephant Birds bash frantically against the bars, showering luminous golden feathers across the straw. Just across the sandy path sit the three empty south-center griffon cages shaded by a canvas awning—their iron padlocks freshly picked rather than broken!',
      allowExplorationActivityPick: false,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Calm the Golden Elephant Birds AND inspect the pried-open griffon latches to uncover the saboteur’s tool.',
      hotspots: [
        {
          id: 'hs-s4-calm-birds',
          label: 'Calm the Panicked Golden Elephant Birds',
          description:
            'Speak softly, scatter grain from the keeper’s wheelbarrow, and shield their delicate golden plumes.',
          skill: 'nature',
          dc: 18,
          timeMinutes: 10,
          setFlagOnSuccess: 's4_elephant_birds_calmed',
          outcomes: {
            criticalSuccess:
              'Not a single golden tail-plume breaks! All three giant birds tuck their heads softly and nibble grain from your open hands while Mada cheers from the roof rail!',
            success:
              'Your steady voice settles the flock back onto fresh straw without serious harm.',
            failure:
              'A flurry of bruised feathers bursts into the air before you manage to slide the outer latch shut safely.',
          },
        },
        {
          id: 'hs-s4-griffon-lockpick',
          label: 'Search the Dust Beneath the Empty Griffon Cages',
          description:
            'Examine the unforced padlocks and trampled straw under the white canvas awning.',
          skill: 'thievery',
          dc: 18,
          timeMinutes: 10,
          setFlagOnSuccess: 's4_lockpick_found',
          noticesSeedId: 'seed-b2-frogkin-lockpick',
          outcomes: {
            criticalSuccess:
              'Tucked beneath a hay bale lies a distinctive **extended-grip brass lockpick** wrapped in swamp-reed twine—engineered specifically for long webbed frog-kin fingers! Whoever freed the Welcome Walk griffons AND unlocked today’s pens works for Kafira’s infamous Marsh Queen!',
            success:
              'You recover a peculiar long-handled brass lockpick sized for webbed hands—proving a frog-kin burglar sabotaged both the griffons and today’s yard.',
            failure:
              'Even without reading the lock tumblers, you spot the glint of a long webbed-grip brass lockpick half-buried beside the awning post!',
          },
        },
      ],
      returnNodeId: 's4-menagerie-hub',
      nextNodeId: 's4-menagerie-hub',
      nextLabel: 'Return to the Menagerie Service Path',
      completionFlag: 's4_birds_and_clue_done',
    },

    's4-basilisk-prep': {
      id: 's4-basilisk-prep',
      type: 'exploration',
      title: 'The Keeper Shed & Basilisk Containment',
      location: 'Mada’s Menagerie · East Enclosure',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
      restAvailability: 'short_only',
      narration:
        'Heavy claws scrape across the eastern dirt path as Mada’s stout, eight-legged basilisk waddles through its unlatched gate, eyes glowing pale amber. Inside the adjacent red-tiled shed hang Mada’s specialized husbandry tools.',
      allowExplorationActivityPick: false,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Grab the polished mirror buckler or preserved basilisk blood before stepping into the eastern lane.',
      hotspots: [
        {
          id: 'hs-s4-mirror-kit',
          label: 'Retrieve Mada’s Mirror Buckler & Preserved Basilisk Blood',
          description:
            'Angle the polished bronze mirror to reflect the beast’s petrifying stare and pocket two emergency reversal vials.',
          skill: 'perception',
          dc: 17,
          timeMinutes: 5,
          setFlagOnSuccess: 's4_mirror_shield_found',
          outcomes: {
            success:
              'You snatch the gleaming mirror buckler and both preserved-blood vials off the rack—ready to herd the basilisk safely back into its pen without losing a single limb to stone!',
            failure:
              'You grab the emergency vials just as the basilisk swings its blunt snout around the planter bed!',
          },
        },
      ],
      returnNodeId: 's4-menagerie-hub',
      nextNodeId: 's4-basilisk-combat',
      nextLabel: 'Contain the Loose Basilisk',
    },

    's4-basilisk-combat': {
      id: 's4-basilisk-combat',
      type: 'combat',
      title: 'Loose Basilisk in the East Pen',
      location: 'Mada’s Menagerie · East Enclosure',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.menagerieBasilisk),
      victoryFlag: 's4_basilisk_secured',
      victoryNarration:
        'Averted eyes and clever flashes of the mirror buckler force the grumpy basilisk lumbering backward into its shaded trough pen—latch slammed shut and double-pinned!',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-menagerie-hub',
    },

    's4-storm-beast-combat': {
      id: 's4-storm-beast-combat',
      type: 'combat',
      title: 'Rampaging Storm-Beast & Panicked Elephant Bird',
      location: 'Mada’s Menagerie · Southeast Enclosure',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.menagerieStormBeast),
      victoryFlag: 's4_storm_secured',
      victoryNarration:
        'Static arcs fizzle harmlessly into the sand as your cohort pins the exhausted storm-beast back behind the southeast timber gate and ushers the last ruffled bird safely indoors!',
      allowPostCombatRecovery: true,
      nextNodeId: 's4-menagerie-hub',
    },

    's4-mada-debrief': {
      id: 's4-mada-debrief',
      type: 'conversation',
      title: 'Mada’s Gratitude & The Marsh Queen’s Trail',
      location: 'Mada’s Wondrous Menagerie · Front Courtyard',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
      restAvailability: 'short_only',
      introNarration:
        'Dusty, bruised, and grinning from ear to ear, Mada inspects every latched circular enclosure in disbelief—not a single animal slain, not a single neighboring stall trampled. She unclips a small brass whistle and pours four tall mugs of cool tamarind juice.',
      startTurnId: 'turn-mada-thanks',
      returnNodeId: 's4-chapter1-hub',
      nextNodeId: 's4-chapter1-hub',
      turns: {
        'turn-mada-thanks': {
          id: 'turn-mada-thanks',
          speakerName: 'Mada',
          speakerRole: 'Grateful Menagerie Proprietor',
          text: '"Every creature breathing, every pen bolted—even my old basilisk didn’t chip a tooth! Take my sincere apology for snapping earlier, Attendants. And show me what you pulled out of the griffon straw!"',
          options: [
            {
              id: 'opt-mada-check-ledger',
              label: '[Society] Review Mada’s visitor ledger to see if any suspicious buyers asked about her griffons or padlocks this week.',
              tone: 'Analytical',
              skill: 'society',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's4_mada_ledger_checked',
              outcomes: {
                success:
                  'Two days before Welcome Walk, a hooded courier wearing marsh-mud on his boots paid silver to linger near the griffon awning—and asked when Mada’s evening feeding shift changed!',
                failure:
                  'Mada’s ink-smudged tally lists dozens of ordinary bazaar sightseers, none standing out on paper.',
              },
            },
            {
              id: 'opt-mada-tend-beasts',
              label: '[Medicine/Nature] Check the tigers and storm-beast for scrapes and offer to send Verdant Canopy healers tomorrow.',
              tone: 'Compassionate',
              skill: 'nature',
              dc: 17,
              stayOnTurn: true,
              setsFlag: 's4_mada_healers_promised',
              outcomes: {
                success:
                  'Mada grins warmly, visibly touched. "Not a bruise worse than a stubbed paw! Tell your Verdant Canopy friends they’re welcome behind my fence anytime."',
                failure:
                  'Mada chuckles warmly: "Don’t worry—they’re tougher than they look, and already eyeing their supper troughs!"',
              },
            },
            {
              id: 'opt-mada-show-pick',
              label: 'Hold up the extended frog-kin brass lockpick wrapped in marsh-reed twine.',
              tone: 'Investigative',
              setsFlag: 's4_menagerie_nonlethal',
              nextTurnId: 'turn-mada-marsh-queen',
              outcomes: {
                success:
                  'Mada’s face goes cold with recognition. "Swamp-reed twine and a webbed thumb-ring... That’s **Lady Frog-Foot’s** crew—people call her the **Marsh Queen** out by Thieves’ Swamp! Someone with deep pockets paid her gang to turn my griffons loose on Welcome Walk as a distraction!"',
              },
            },
            {
              id: 'opt-mada-chime-witness',
              label: 'Present the lockpick AND ask Mada to sign a joint affidavit for Captain Ayo’s Chime-Ringers clearing her shop’s name.',
              tone: 'Civic',
              setsFlag: 's4_menagerie_nonlethal',
              nextTurnId: 'turn-mada-marsh-queen',
              outcomes: {
                success:
                  'Mada grabs a quill eagerly as she recognizes the marsh-reed twine: "That’s **Lady Frog-Foot’s** crew out in Thieves’ Swamp—and clearing my good name with Captain Ayo’s Chime-Ringers means the world to me!"',
              },
            },
          ],
        },

        'turn-mada-marsh-queen': {
          id: 'turn-mada-marsh-queen',
          speakerName: 'Mada',
          speakerRole: 'Ally of the Sunbough Collegium',
          text: '"Tell High Chronicler Sefu and the **Kafira Chime-Ringers** that Mada’s Wondrous Menagerie stands behind your cohort from this day on. And when you cross paths with the Marsh Queen’s people—watch the canal bridges; she keeps a monster crocodile in her moat!"',
          options: [
            {
              id: 'opt-mada-ask-croc',
              label: '[Ask] "What else do you know about that moat crocodile—does it have a keeper’s whistle or weak spot?"',
              tone: 'Prepared',
              stayOnTurn: true,
              setsFlag: 's4_old_thrasher_rumor',
              outcomes: {
                success:
                  'Mada lowers her voice: "Boatmen call it **Old Thrasher**—a half-blind river giant trained to answer brass marsh-whistles! If you ever snag one of Frog-Foot’s whistles, you won’t have to fight the poor brute at all."',
              },
            },
            {
              id: 'opt-mada-invite-ceremony',
              label: 'Invite Mada to attend your Conversant promotion ceremony at Tireless Auditorium as an honored guest.',
              tone: 'Warm',
              stayOnTurn: true,
              setsFlag: 's4_mada_invited',
              outcomes: {
                success:
                  'Mada lets out a delighted laugh. "Me, sitting front row at the Sunbough Collegium? I’ll wear my finest bronze bangles and cheer louder than your whole dormitory!"',
              },
            },
            {
              id: 'opt-mada-finish',
              label: 'Thank Mada warmly and carry the evidence back to Sunbough Island.',
              concludesConversation: true,
              setsFlag: 's4_menagerie_cleared',
              outcomes: {
                success:
                  'With both the Storeroom Wing conspiracy and the Menagerie sabotage unraveled, your cohort heads back across the canal bridge to report to High Chronicler Sefu!',
              },
            },
          ],
        },
      },
    },

    // ── CONVERSANT PROMOTION CEREMONY (ALL 9 SPIRE PEERS!) ───────────────────

    's4-conversant-ceremony': {
      id: 's4-conversant-ceremony',
      type: 'downtime',
      title: 'Elevation to Conversant Rank',
      location: 'Sunbough Collegium · Tireless Auditorium & Lantern Lawn',
      backdropUrl: SUNBOUGH_MAPS.auditorium.url,
      restAvailability: 'full',
      narration:
        'Lanterns strung in gold and emerald illuminate Tireless Auditorium as High Chronicler Sefu drapes richly embroidered **Conversant** sashes over your shoulders—authorizing your cohort to act as official civic envoys throughout all of Kafira! Before you step onto the city’s civic commission board, your Spire Dormitory classmates crowd the dais to toast your promotion—and Zahir Slypaw already has a mischievous grin ready.',
      downtimeDays: 7,
      vignettes: [
        {
          id: 'vig-s4-zahir-tart',
          npcId: 'zahir-slypaw',
          title: 'Zahir Slypaw’s Mango-Tart Toast',
          prompt:
            'Right as you pause dramatically in your formal Conversant speech, Zahir Slypaw leans forward from the front pew cradling a stolen kitchen pastry: "Magnificent rhetoric, honored Conversants—truly moving—now tell the assembly the question Kafira REALLY cares about: does Conversant rank get double mango tarts at supper, or am I wasting my time studying?"',
          responses: [
            {
              id: 'resp-zahir-banter',
              label: 'Play along with quick wit—promise to sponsor a formal Cascade Weaver petition for extra mango tarts.',
              skill: 'performance',
              dc: 18,
              setsFlag: 's4_ceremony_witty',
              outcomes: {
                criticalSuccess:
                  'The entire auditorium bursts into roaring laughter—even High Chronicler Sefu wipes tears of mirth from his eyes! Zahir salutes you with his tart and whispers later: "Best promotion speech in twenty years."',
                success:
                  'Warm chuckles ripple across the pews, turning stiff formality into genuine campus joy.',
                failure:
                  'Zahir grins anyway and slides you half his mango tart once you step down from the dais.',
              },
            },
            {
              id: 'resp-zahir-sincere',
              label: 'Smile warmly and dedicate the speech to the classmates—including Zahir—who kept you sharp all first year.',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's4_ceremony_heartfelt',
              outcomes: {
                success:
                  'Zahir’s playful mask softens into rare, genuine pride as Amara Kofi, Kess Bonewhisper, and Silken-Dawn Nyala lead a standing ovation!',
                failure:
                  'Your Spire peers cheer loudly from the front row, drowning out any lingering nerves.',
              },
            },
          ],
        },
        {
          id: 'vig-s4-peers-circle',
          npcId: 'amara-kofi',
          title: 'Lantern Lawn Reception with All Eight Dormmates',
          prompt:
            'Out on the warm lawn afterward, Amara Kofi, Torin Skyflame, Kess Bonewhisper (Pebble perched proudly on her staff), Dario Cipher, Sadia Omen, Ndali Whisperbone (with river-croc Miri), Kweku Talespin, and Silken-Dawn Nyala gather around a long spice-tea table to hear what you found in the Old Storeroom Wing.',
          responses: [
            {
              id: 'resp-peers-share-clues',
              label: 'Brief your Spire Dormitory allies candidly on the Coil Spies, the halfling sun-chisel mark, and the Marsh Queen’s lockpick.',
              setsFlag: 's4_peers_briefed',
              outcomes: {
                success:
                  'Dario immediately sketches the sun-chisel mark into his coded notebook, Sadia shivers excitedly about "serpents in the canals," Ndali vows to listen for rumors at Chroniclers’ Hearth, and Kweku offers to keep watch near Instructor Koride’s dome while your cohort serves Kafira!',
              },
            },
            {
              id: 'resp-peers-celebrate',
              label: 'Keep the dark conspiracy brief tonight and share a celebratory board game and lantern songs with your friends.',
              setsFlag: 's4_peers_celebrated',
              outcomes: {
                success:
                  'Kweku breaks out his prized river-trade board, Torin juggles glowing ember-stones, and Kess laughs so hard Pebble flaps onto Sadia’s hat—reminding you exactly what you are fighting to protect.',
              },
            },
          ],
        },
      ],
      nextNodeId: 's4-debrief',
      nextLabel: 'Conclude Chapter 1 & Step Into Kafira as Conversants',
      completionFlag: 's4_ceremony_complete',
    },

    's4-debrief': {
      id: 's4-debrief',
      type: 'debrief',
      title: 'Book 2, Chapter 1 Complete · Conversants of the Sunbough Collegium',
      location: 'Sunbough Collegium · High Chronicler’s Court',
      baseSummary:
        'You have completed Session 4 (Book 2, Chapter 1: The Learned One Returns)! Your cohort impressed High Chronicler Sefu, unmasked serpentfolk Coil Spies brewing caustic insect-acid solvent beside Instructor Koride’s domed lab, traced Book 1’s Welcome Walk griffons to Mada’s sabotaged menagerie, and earned formal promotion to Conversant rank at Level 5. Kafira’s Chime-Ringers and civic board now await your cohort in Session 5.',
      xpAward: 720,
      goldAwardPerPc: 65,
      reputationAward: 8,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Next in Session 5 (Book 2, Chapter 2A · Service to Kafira, Levels 5–6): Cross the canal bridges into Kafira’s concentric wards for six civic commissions—including the 5-stage Bazaar-to-Gardens Chase, Community Repair, Rethor’s Gang Shack, the 5-round Tall Tails Storytelling Contest, Ghost Stories, and the Carnivorous Gardens!',
    },
  },
};
