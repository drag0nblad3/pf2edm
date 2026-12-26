import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK2_ENCOUNTER_MAP } from './encountersBook2';
import { SUNBOUGH_BOOK2_MAPS, SUNBOUGH_MAPS } from './maps';

/**
 * Book 2, Chapter 3: The Flooded Manor, Ordeal of the Caustic Egg & Graduation (Levels 7 -> 8).
 * Session 7 of Canopy of a Thousand Voices.
 *
 * Features all 11 rooms (G1-G11) of Magistrate-Mayor Asani's Flooded Manor,
 * peaceful storytelling Grodairs in the flooded study/kitchen (G5),
 * floating talking-drum distraction of the Ballroom River-Leviathan (G6-G7),
 * rescuing the suspicious real Magistrate-Mayor Asani (G10),
 * Salathar the Mirror-Tongue's interactive Confuse Identity crisis (G11),
 * the ethical confrontation with Instructor Koride over the Caustic Egg,
 * and the Lore-Speaker Graduation Ceremony reaching Level 8!
 */
export const SUNBOUGH_SESSION_7_FLOODED_MANOR: SessionModule = {
  id: 'sunbough-s7-flooded-manor',
  schemaVersion: 2,
  sessionNumber: 7,
  title: 'The Flooded Manor & Graduation',
  subtitle: 'Book 2 Finale · Chapter 3 Climax, Caustic Egg & Lore-Speaker Elevation',
  golarionRegion: 'Asani’s Flooded Manor & The Sunbough Collegium · Kafira',
  levelRange: { min: 7, max: 8 },
  advancementXp: 1000,
  downtimeDays: 14,
  ventureCaptain: 'High Chronicler Sefu & Lore-Keeper Tunde Osei',
  summary:
    'Infiltrate all eleven rooms of Magistrate-Mayor Asani’s deliberately flooded canal estate—outwitting disguised sentries, befriending storytelling Grodairs, distracting a music-loving River-Leviathan with floating drums, rescuing the real Mayor, and shattering Salathar the Mirror-Tongue’s fractured identity—before confronting Instructor Koride over the Caustic Egg and graduating as Lore-Speakers at Level 8!',
  continuityNotes:
    'Completes the Book 2 serpentfolk infiltration arc begun with Book 1’s emerald serpent-knot wax seal, resolves the mystery behind the caustic formic acid from Session 4’s Old Storeroom Wing, elevates the cohort to Lore-Speaker faculty standing (Level 8), and plants the grand Books 3–6 arc around the relocated Caustic Egg.',
  foreshadowingSeeds: [
    {
      id: 'seed-b2-caustic-egg-relocated',
      title: 'The Relocated Caustic Egg',
      hintText:
        'Instructor Koride’s impervious, acid-weeping insect relic—coveted by serpentfolk spies across two entire books—is bound for secure archival relocation under Council watch, hinting at an older hive-bound intelligence waiting beyond Kafira.',
      originSession: 7,
      status: 'seeded',
      triggerFlag: 's7_koride_resolved',
    },
    {
      id: 'seed-b2-lore-speaker-obelisk',
      title: 'Names Carved Into the Lore-Speaker Obelisk',
      hintText:
        'Graduating as full Lore-Speakers authorizes your cohort to lead younger initiates on field expeditions beyond Kafira in Book 3 (Hurricane’s Howl).',
      originSession: 7,
      status: 'seeded',
      triggerFlag: 's7_graduation_complete',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s7-salathar-identity',
      question:
        'In the northern illusory suite, Salathar had worn Magistrate-Mayor Asani’s mask so thoroughly that he lost track of where his own schemes ended and Asani’s civic pride began. What did shattering the Mirror-Tongue’s false face reveal about the difference between a Sunbough spirit mask and a deceptive disguise?',
      requiresFlag: 's7_salathar_defeated',
      priority: 15,
      dmNote: 'Connects Book 1 spirit-mask symbolism with Book 2’s Confuse Identity climax.',
    },
    {
      id: 'refl-s7-koride-egg',
      question:
        'Back in Session 4, High Chronicler Sefu asked how you would confront a brilliant colleague keeping dangerous insect-alchemy behind locked doors. Facing Instructor Koride over the Caustic Egg, did your cohort live up to the answer you gave him?',
      requiresFlag: 's7_koride_resolved',
      priority: 14,
      dmNote: 'Callbacks directly to Session 4’s Q3 ethical hypothetical!',
    },
    {
      id: 'refl-s7-grodair-tales',
      question:
        'Even in the middle of a flooded serpentfolk stronghold, pausing to share stories with three river-fey Grodairs won friends instead of corpses. Which moment in Book 2 best captured the spirit of a Sunbough scholar?',
      requiresFlag: 's7_grodairs_befriended',
      priority: 11,
      dmNote: 'Celebrates peaceful Folklorist roleplay in the Flooded Manor.',
    },
    {
      id: 'refl-s7-graduation-vow',
      question:
        'Standing before the Lore-Speaker Obelisk with all nine Spire Dormitory classmates, your mentors, and the grateful citizens of Kafira—what is the first lesson you hope to teach the next generation of initiates?',
      priority: 8,
      dmNote: 'Launches the party into Book 3 faculty mentorship at Level 8.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's7-grodairs-parley',
      defaultTargetId: 's7-grodairs-combat',
      targetNodeId: 's7-flooded-hall-hub',
      requiresFlag: 's7_grodairs_befriended',
      label: 'Swap Tales Respectfully & Befriend the Three Grodairs (Full 80 XP Bypass)',
      xpReward: 80,
    },
    {
      fromNodeId: 's7-ballroom-approach',
      defaultTargetId: 's7-leviathan-combat',
      targetNodeId: 's7-ballroom-bypass-wrap',
      requiresFlag: 's7_leviathan_distracted',
      label: 'Float a Talking Drum Into the Canal Breach to Lure the River-Leviathan Away (Full 80 XP Bypass)',
      xpReward: 80,
    },
  ],
  startNodeId: 's7-manor-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-23T00:00:00.000Z',
  nodes: {
    // ── OPENING: NIGHT COUNCIL BEFORE THE FLOODED MANOR ──────────────────────

    's7-manor-briefing': {
      id: 's7-manor-briefing',
      type: 'conversation',
      title: 'Lanterns Over the Breached Canal Wall',
      location: 'Kafira East Ring · Outside Asani’s Flooded Manor',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Complete Daily Preparations before crossing into the Flooded Manor.',
      introNarration:
        'Cool evening mist drifts over the lush eastern garden of **Magistrate-Mayor Asani’s Manor**. From outside the perimeter wall you can hear the eerie rush of canal water pouring steadily through both breached flanks of the marble mansion—as though someone deliberately turned the entire ground floor into a sunken turquoise lagoon!\n\nBeneath a palm awning across the lane, **High Chronicler Sefu**, **Lore-Keeper Tunde Osei**, and **Bell-Captain Ayo** review Woodcarver Gona’s recovered side-gate key and Kriki’s sworn testimony. "My Chime-Ringers have quietly ringed every bridge on this ward so no serpent slips into the canals," Bell-Captain Ayo whispers firmly. "If the real Magistrate-Mayor is still breathing inside, only your cohort has the grace, magic, and cool nerves to bring him out alive."',
      startTurnId: 'turn-s7-plan-1',
      returnNodeId: 's7-manor-entrance-parley',
      nextNodeId: 's7-manor-entrance-parley',
      turns: {
        'turn-s7-plan-1': {
          id: 'turn-s7-plan-1',
          speakerName: 'High Chronicler Sefu & Bell-Captain Ayo',
          speakerRole: 'Pre-Infiltration Council',
          text: 'Sefu taps the Flooded Manor architectural blueprint spread atop an upturned crate: "Eleven chambers in total—a dry south vestibule and reflecting pool (G1–G2), a completely flooded central hall and four watery wings (G3–G7), and a raised dry northern suite up curved marble steps (G8–G11). Watch for magical traps in the standing water—and check every room carefully before confronting the impostor at the north hearth!"',
          options: [
            {
              id: 'opt-s7-study-blueprint',
              label: '[Architecture/Arcana] Study the manor’s drainage conduits and spot where electrical or serpent wards might sit.',
              topicTag: 'Manor Blueprint',
              skill: 'arcana',
              dc: 22,
              stayOnTurn: true,
              setsFlag: 's7_blueprint_studied',
              outcomes: {
                success:
                  'Sharp eye! The east and west sluice-cuts were carved deliberately to flood G3–G7 to waist depth—AND there is a hidden servants’ staircase tucked behind the northeast Musicians’ Chamber (G7) leading straight up to the locked northeast bedroom (G10)!',
                failure:
                  'You memorize the main central stairs rising from the flooded grand hall (G3) into the dry northern meeting room (G8).',
              },
            },
            {
              id: 'opt-s7-ask-ayo-perimeter',
              label: '[Society/Tactics] Coordinate bridge-watch signals, roof-parapet chimes, and escape skiffs with Bell-Captain Ayo.',
              topicTag: 'Watch Perimeter',
              stayOnTurn: true,
              setsFlag: 's7_watch_coordinated',
              outcomes: {
                success:
                  'Ayo taps his brass signal horn: "Two boats sit shadowed beneath the east garden willow. If you slip Magistrate-Mayor Asani out the secret side stairwell, flash a blue lantern twice—we’ll spirit him straight to Sunbough Island!"',
              },
            },
            {
              id: 'opt-s7-sense-sefu-egg',
              label: '[Sense Motive] Read High Chronicler Sefu’s tense silence—ask if he suspects what relic on Sunbough drew Salathar to Kafira.',
              topicTag: 'Sense Motive',
              dc: 22,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's7_sefu_suspicion_read',
              outcomes: {
                criticalSuccess:
                  'Sefu’s eyes flick briefly toward Instructor Koride’s distant domed lab across the canal: "I have my fears, Conversants—fears I pray are wrong. Bring me every ledger Salathar keeps upstairs before we accuse a colleague without iron proof."',
                success:
                  'You sense Sefu already worries a secret inside Sunbough itself baited this whole conspiracy—confirming why capturing Salathar’s council journal matters so deeply.',
                failure:
                  'High Chronicler Sefu’s weathered expression stays serene as ancient sandstone, keeping your focus squarely on tonight’s rescue.',
              },
            },
            {
              id: 'opt-s7-check-flood',
              label: '[Nature/Crafting] Sample the turbid canal water trickling from the breached east wall to guess what creatures lurk inside.',
              topicTag: 'Floodwater Clues',
              skill: 'nature',
              dc: 21,
              stayOnTurn: true,
              setsFlag: 's7_flood_sampled',
              outcomes: {
                success:
                  'You catch three unmistakable scents: musk of giant river cobras, crisp river-fey blossom pollen, and the heavy muddy tang of an apex River-Leviathan—plus faint rhythmic splashing near the northwest study!',
                failure:
                  'The rushing water smells strongly of canal silt and wet limestone; keep your eyes peeled once past the dry vestibule.',
              },
            },
            {
              id: 'opt-s7-enter-manor',
              label: 'Unlock the palm-shaded southern garden gate and step toward the curved entrance steps (G1)!',
              nextTurnId: 'turn-s7-plan-2',
              outcomes: {
                success:
                  'Lore-Keeper Tunde rests a steady hand briefly on your shoulders: "Bring Magistrate-Mayor Asani home safe—and bring this conspiracy into the light."',
              },
            },
          ],
        },

        'turn-s7-plan-2': {
          id: 'turn-s7-plan-2',
          speakerName: 'Bell-Captain Ayo',
          speakerRole: 'Watch Coordinator · Kafira Chime-Ringers',
          text: '"One long chime from the roof parapet when the manor is clear, Conversants—Kafira stands behind you!"',
          options: [
            {
              id: 'opt-s7-stealth-entry',
              label: '[Stealth] Slip quietly along the palm-shaded colonnade toward the curved entrance steps (G1) to listen first.',
              tone: 'Cautious',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your boots glide silently across the dry marble porch toward the lantern-lit vestibule (G2).',
              },
            },
            {
              id: 'opt-s7-diplomatic-front',
              label: '[Bold Front] Walk openly up the southern steps displaying your bronze Chime-Ringer badges to test whoever answers the door.',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Lantern light catches your bronze tokens as you stride purposefully into the dry entrance vestibule (G2).',
              },
            },
            {
              id: 'opt-s7-cross-gate',
              label: 'Approach the curved southern entrance steps of the Flooded Manor (G1) in tight tactical formation.',
              tone: 'Focused',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your boots whisper up the dry marble steps toward the lantern-lit vestibule (G2).',
              },
            },
          ],
        },
      },
    },

    // ── ENTRANCE VESTIBULE (G1-G2): DISGUISED SERPENTFOLK SENTRIES ───────────

    's7-manor-entrance-parley': {
      id: 's7-manor-entrance-parley',
      type: 'conversation',
      title: 'The Dry Vestibule & Reflecting Pool (G1–G2)',
      location: 'Flooded Manor · South Vestibule',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'short_only',
      introNarration:
        'A warm limestone foyer stretches behind the southern double doors, lined with cedar benches on the west, salon tables on the east, and a curved turquoise reflecting pool shimmering straight ahead. Three immaculately dressed "manor retainers" wearing wide-brimmed feathered caps step smoothly forward—yet the water rushing loudly beyond the glass archway behind them smells sharply of river mud and reptile musk!\n\n"Good evening, esteemed Sunbough Conversants!" the head butler announces in an eerily sibilant cadence. "Regrettably, Magistrate-Mayor Asani is hosting a private civic gala upstairs while plumbers mend a minor fountain leak. Do return on Fireday!"',
      startTurnId: 'turn-g2-bluff',
      returnNodeId: 's7-manor-entrance-combat',
      nextNodeId: 's7-manor-entrance-combat',
      turns: {
        'turn-g2-bluff': {
          id: 'turn-g2-bluff',
          speakerName: '"Head Butler" & Disguised Retainers',
          speakerRole: 'Serpentfolk Sentries in Hats of Disguise (G2)',
          text: '"Truly, no need to step past the reflecting pool—just hand over your summons and be on your way!"',
          options: [
            {
              id: 'opt-g2-spot-disguise',
              label: '[Perception/Sense Motive] Pierce their tarnished Hats of Disguise and spot the scaled venom-guard crouched behind the reflecting pool!',
              topicTag: 'Sense Motive',
              dc: 22,
              isSecret: true,
              checkAction: 'sense-motive',
              setsFlag: 's7_entrance_spotted',
              nextTurnId: 'turn-g2-unmask',
              outcomes: {
                criticalSuccess:
                  'Clear as daylight! All three retainers flicker with faint illusion auras around their feathered hats—two Coil Spies flanking the benches and an armored Aapoph sentinel poised behind the curved pool rim! You rob them completely of ambush advantage!',
                success:
                  'You catch a telltale sideways blink and the glint of curved blades beneath their silk waistcoats—they are serpentfolk guards stalling for an ambush!',
                failure:
                  'Before you can read past their polite bows, a low hiss cuts through the room as illusion magic peels away!',
              },
            },
            {
              id: 'opt-g2-deception-courier',
              label: '[Deception] Flash an emerald serpent-knot wax scrap and pose as urgent marsh runners from Thieves’ Swamp to throw their ambush off-guard!',
              tone: 'Sly',
              skill: 'deception',
              dc: 22,
              setsFlag: 's7_entrance_spotted',
              nextTurnId: 'turn-g2-unmask',
              outcomes: {
                criticalSuccess:
                  'The head butler blinks in startled hesitation—"Wait, Frog-Foot sent SUNBOUGH robes?!"—giving your cohort a clean half-second head start as their disguises unravel!',
                success:
                  'Your bold counter-bluff breaks their synchronized flanking timing just as they reach for concealed steel!',
                failure:
                  '"Cute theater, warm-bloods—Salathar warned us you’d show up!" the butler hisses!',
              },
            },
            {
              id: 'opt-g2-society-etiquette',
              label: '[Society] Call out their glaring Kafira protocol blunder—Magistrate-Mayor Asani NEVER holds closed galas on Fireday eve!',
              tone: 'Scholarly',
              skill: 'society',
              dc: 21,
              setsFlag: 's7_entrance_spotted',
              nextTurnId: 'turn-g2-unmask',
              outcomes: {
                success:
                  'Caught flat-footed on local custom, the flanking retainers trade guilty glances—giving away their exact positions behind the cedar benches!',
                failure:
                  'The head butler smoothly sneers—"Civic schedules change, scholar!"—before shedding his feathered hat in a flash of green scales!',
              },
            },
            {
              id: 'opt-g2-arcana-glimmer',
              label: '[Arcana] Trace the telltale illusion shimmer around their wide-brimmed hats and dispel their masquerade aloud!',
              topicTag: 'Illusion Magic',
              skill: 'arcana',
              dc: 21,
              setsFlag: 's7_entrance_spotted',
              nextTurnId: 'turn-g2-unmask',
              outcomes: {
                success:
                  'Pinpointing the *Hat of Disguise* transmutation seams forces the sentries to drop their act prematurely—sparing you a surprise strike from the pool!',
                failure:
                  'The shimmering disguises ripple like heat haze right as all three sentries draw venom-coated blades!',
              },
            },
            {
              id: 'opt-g2-blunt-reveal',
              label: 'Hold up the assassin’s Serpent-Knot Writ and declare the Flooded Manor under civic arrest!',
              tone: 'Bold',
              nextTurnId: 'turn-g2-unmask',
              outcomes: {
                success:
                  'The head butler’s polite smile stretches into a cold fang-lined grin as all three feathered hats dissolve into mist!',
              },
            },
          ],
        },

        'turn-g2-unmask': {
          id: 'turn-g2-unmask',
          speakerName: 'Unmasked Manor Sentries',
          speakerRole: 'Serpentfolk Guards · Reflecting Pool',
          text: '"So the little Conversants survived our elven friend after all! Keep them out of the grand hall—the Mirror-Tongue must not be disturbed!"',
          options: [
            {
              id: 'opt-g2-intimidate-drop',
              label: '[Intimidation DC 22] Warn the sentries that Bell-Captain Ayo’s Chime-Ringers have sealed every bridge—drop your weapons now!',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 22,
              concludesConversation: true,
              setsFlag: 's7_sentries_rattled',
              outcomes: {
                success:
                  'The two Coil Spies falter visibly glancing toward the latched garden doors—rattled as battle breaks out around the pool!',
                failure:
                  '"The Coil answers no canal watch!" the armored sentinel roars, splashing forward!',
              },
            },
            {
              id: 'opt-g2-flank-pool',
              label: 'Spread wide around both sides of the reflecting pool to deny the armored sentinel a bottleneck!',
              tone: 'Tactical',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort splits smoothly across the marble tiles as battle erupts in the vestibule!',
              },
            },
            {
              id: 'opt-g2-fight',
              label: 'Break straight through the disguised sentries around the reflecting pool!',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'Water sprays off the curved stone rim as battle erupts across the entrance vestibule!',
              },
            },
          ],
        },
      },
    },

    's7-manor-entrance-combat': {
      id: 's7-manor-entrance-combat',
      type: 'combat',
      title: 'Disguised Sentries at the Reflecting Pool',
      location: 'Flooded Manor · Vestibule (G1–G2)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorEntranceGuards),
      victoryFlag: 's7_entrance_cleared',
      victoryNarration:
        'The three serpentfolk guards drop across the marble tiles, spilling a tarnished *Hat of Disguise* beside the reflecting pool. Swinging open the central archway reveals the breathtaking—and perilous—sight of the **Submerged Grand Hall (G3)**: waist-deep turquoise canal water swirling over a sunken ornate carpet, crackling faintly with blue sparks along the eastern pillars!',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-manor-greeting-combat',
    },
    's7-manor-greeting-combat': {
      id: 's7-manor-greeting-combat',
      type: 'combat',
      title: 'The Venom Caller at the Door',
      location: 'Flooded Manor · Vestibule (G1–G2)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorGreeting),
      victoryFlag: 's7_greeting_room_cleared',
      victoryNarration:
        'Atath throws down her staff once her guards are beaten. "Take him," she says. "He thinks he is one of you now. He will not even answer to his own name."',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-flooded-hall-hub',
    },

    // ── INTERACTIVE 11-ROOM FLOODED MANOR HUB (G3-G11) ───────────────────────

    's7-flooded-hall-hub': {
      id: 's7-flooded-hall-hub',
      type: 'hub',
      title: 'Magistrate-Mayor Asani’s Flooded Manor (G3–G11)',
      location: 'Flooded Manor · Submerged Grand Hall (G3)',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'short_only',
      maxShortRests: 3,
      restReason: 'Pause on the dry southern vestibule steps or northern curved stairs between manor wings to Treat Wounds and refocus.',
      narration:
        'Turquoise canal currents pour through twin shattered walls on the east and west flanks, turning the grand central hall (G3) into a shimmering indoor river streaked with floating driftwood. Four flooded ground-floor chambers branch outward—the **Dining Hall (G4)**, **Flooded Study/Kitchen (G5)** where melodic splashes and storytelling voices echo, **Flooded Ballroom (G6)**, and **Musicians’ Chamber (G7)**—while wide curved marble steps rise north into the dry upper residential wing (**Meeting Hall G8**, **Locked Bedroom G10**, and **Illusory Party Suite G11**)!',
      maxTimeSegments: 5,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 15,
      climaxNodeId: 's7-salathar-parley',
      climaxLabel: 'Room G11 · Crash Salathar’s Illusory Party Suite',
      leads: [
        {
          id: 'lead-g4-dining',
          title: 'Room G4 · Flooded Dining Hall (Giant Water Cobras)',
          location: 'Flooded Manor · Southwest Wing (G4)',
          category: 'Optional Combat',
          description:
            'Clear the venomous Emperor Cobras coiled between the submerged banquet tables and salvage civic antivenom.',
          targetNodeId: 's7-dining-cobras-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-g5-grodairs',
          title: 'Room G5 · Flooded Study & Kitchen (Storytelling Grodairs)',
          location: 'Flooded Manor · Northwest Wing (G5)',
          category: 'Conversation',
          description:
            'Investigate the melodic splashes and cheerful voices echoing around the overturned desk—interrupt politely to befriend three storytelling river fey!',
          targetNodeId: 's7-grodairs-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-g6-ballroom',
          title: 'Rooms G6–G7 · Flooded Ballroom & Musicians’ Chamber (River-Leviathan)',
          location: 'Flooded Manor · Eastern Wing (G6–G7)',
          category: 'Investigation',
          description:
            'Slip past the colossal crocodile-beast lurking in the eastern flood—or float talking drums from G7 to lure it harmlessly clear of the secret stairwell!',
          targetNodeId: 's7-ballroom-approach',
          timeCostSegments: 1,
        },
        {
          id: 'lead-g8-upper',
          title: 'Room G8 · Raised Dry Meeting Hall (Dweomercat & Venom-Caller)',
          location: 'Flooded Manor · Raised North Hall (G8)',
          category: 'Optional Combat',
          description:
            'Climb the curved marble steps above the floodline to shatter the serpentfolk inner council and seize their locked iron journal and cell key.',
          targetNodeId: 's7-upper-meeting-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-g10-asani',
          title: 'Room G10 · Unlock the Northeast Chamber & Rescue Real Magistrate-Mayor Asani',
          location: 'Flooded Manor · Northeast Bedroom (G10)',
          category: 'Conversation',
          description:
            'Use the captured key (or secret stairwell) to reach the imprisoned Mayor—convince him you aren’t another illusion and learn Salathar’s fatal psychic flaw!',
          targetNodeId: 's7-asani-guards-combat',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
        aspectRatio: '24 / 32',
        startXPct: 50,
        startYPct: 62,
        ambientHint: 'Disable the electrified hall ward, explore the flooded wings (G4–G7), breach the dry northern council (G8), rescue Asani (G10), and face Salathar (G11)!',
        markers: [
          {
            id: 'mk-g3-ward',
            label: 'Inspect Sparking Pillars (G3 Ward)',
            subtitle: 'Electrified Water Trap · Arcana/Thievery',
            kind: 'conversation',
            xPct: 50,
            yPct: 52,
            npcName: 'Electrified Water Ward (G3)',
            npcRole: 'Magical Manor Hazard',
            inlineDialogue: {
              greeting:
                'Faint turquoise lightning crackles between two bronze serpent sconces bolted just above the waterline of the Grand Hall (G3)—primed to discharge an electric surge through anyone wading straight toward the northern steps!',
              options: [
                {
                  id: 'inl-g3-disable',
                  label: '[Arcana DC 22] Ground both bronze serpent sconces with dry silk and counter-runes to disarm the Electrified Water Ward!',
                  skill: 'arcana',
                  dc: 22,
                  stayOnTurn: true,
                  setsFlag: 's7_electric_ward_disabled',
                  outcomes: {
                    criticalSuccess:
                      'Clean neutralization! Both bronze sconces pop with harmless sparks and go completely dark—turning the whole central grand hall into safe wading water for your cohort!',
                    success:
                      'You sever the rune-bridge cleanly, draining the deadly charge harmlessly into the floor tiles.',
                    failure:
                      'A sharp jolt stings your knuckles before the ward flickers out—still clearing the way north, albeit noisily!',
                  },
                },
                {
                  id: 'inl-g3-thievery',
                  label: '[Thievery DC 22] Hook the submerged copper grounding chain above the waterline and unclip its discharge pin dry-handed.',
                  skill: 'thievery',
                  dc: 22,
                  stayOnTurn: true,
                  setsFlag: 's7_electric_ward_disabled',
                  outcomes: {
                    criticalSuccess:
                      'Deft fingers! You lift the copper link free without a single spark—leaving both sconces completely inert and salvaging a charged bronze rune-coil!',
                    success:
                      'Click—the discharge pin pops clear, silencing the crackling blue arcs across the central hall.',
                    failure:
                      'Your pick slips with a bright blue pop, stinging your fingertips before the circuit shorts out harmlessly.',
                  },
                },
                {
                  id: 'inl-g3-crafting',
                  label: '[Crafting DC 21] Wedge dry cedar bench-slats behind the brass wall brackets to break the circuit against the damp marble.',
                  skill: 'crafting',
                  dc: 21,
                  stayOnTurn: true,
                  setsFlag: 's7_electric_ward_disabled',
                  outcomes: {
                    success:
                      'Smart dry-insulation engineering! Both sconces flicker twice and go stone cold as the water stops tingling.',
                    failure:
                      'The wet cedar chars sharply before snapping the bracket free—clearing the trap with a loud hiss of steam.',
                  },
                },
                {
                  id: 'inl-g3-causeway',
                  label: '[Survival/Athletics DC 21] Lash floating dining benches into a dry elevated boardwalk hugging the west colonnade.',
                  skill: 'survival',
                  dc: 21,
                  stayOnTurn: true,
                  setsFlag: 's7_electric_ward_disabled',
                  outcomes: {
                    success:
                      'Without even touching the arcane sconces, your cohort glides dry-shod along the steady timber bridge straight toward the northern stairs!',
                    failure:
                      'One plank dips into the turquoise ripples with a mild tingle before you scramble safely onto the dry upper step.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-g4-dining',
            label: 'G4 · Flooded Dining Hall',
            subtitle: 'SW Wing · Giant Water Cobras',
            kind: 'hub_lead',
            xPct: 24,
            yPct: 60,
            hubLeadId: 'lead-g4-dining',
            targetNodeId: 's7-dining-cobras-combat',
          },
          {
            id: 'mk-g5-kitchen',
            label: 'G5 · Flooded Kitchen/Study (Grodairs)',
            subtitle: 'NW Wing · Storytelling River Fey!',
            kind: 'hub_lead',
            xPct: 24,
            yPct: 38,
            hubLeadId: 'lead-g5-grodairs',
            targetNodeId: 's7-grodairs-parley',
          },
          {
            id: 'mk-g6-ballroom',
            label: 'G6–G7 · Ballroom & Music Wing',
            subtitle: 'East Wing · River-Leviathan & Floating Drums',
            kind: 'hub_lead',
            xPct: 78,
            yPct: 52,
            hubLeadId: 'lead-g6-ballroom',
            targetNodeId: 's7-ballroom-approach',
          },
          {
            id: 'mk-g8-upper',
            label: 'G8 · Dry Northern Meeting Hall',
            subtitle: 'Dweomercat & Serpent Cabal (Severe 7)',
            kind: 'hub_lead',
            xPct: 50,
            yPct: 24,
            hubLeadId: 'lead-g8-upper',
            targetNodeId: 's7-upper-meeting-combat',
          },
          {
            id: 'mk-g10-asani',
            label: 'G10 · Locked Northeast Chamber',
            subtitle: 'Rescue Real Magistrate-Mayor Asani!',
            kind: 'hub_lead',
            xPct: 76,
            yPct: 20,
            hubLeadId: 'lead-g10-asani',
            targetNodeId: 's7-asani-guards-combat',
          },
          {
            id: 'mk-g11-salathar',
            label: 'G11 · Northern Illusory Party Suite',
            subtitle: 'CLIMAX · Salathar the Mirror-Tongue',
            kind: 'climax',
            xPct: 50,
            yPct: 10,
            targetNodeId: 's7-salathar-parley',
          },
        ],
      },
    },

    // ── G4: FLOODED DINING HALL ──────────────────────────────────────────────

    's7-dining-cobras-combat': {
      id: 's7-dining-cobras-combat',
      type: 'combat',
      title: 'Water Cobras of the Flooded Dining Hall',
      location: 'Flooded Manor · Dining Hall (G4)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorDiningCobras),
      victoryFlag: 's7_g4_cleared',
      victoryNarration:
        'The water settles calm between the twin submerged dining tables as you retrieve two vials of potent antivenom and engraved civic silverware—making the western flood passage clear toward Room G5.',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-flooded-hall-hub',
    },

    // ── G5: STORYTELLING FEY RIVER-BEASTS (GRODAIRS — PEACEFUL BYPASS!) ──────

    's7-grodairs-parley': {
      id: 's7-grodairs-parley',
      type: 'conversation',
      title: 'The Storytelling Circle of the Flooded Study (G5)',
      location: 'Flooded Manor · Flooded Study & Kitchen (G5)',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'short_only',
      introNarration:
        'Around an overturned mahogany desk bobbing gently amid floating parchment scrolls, **three whimsical, tentacle-snouted river fey—Grodairs**—splash waist-deep in the clear turquoise floodwater! They haven’t noticed your weapons yet; the largest Grodair is dramatically waving a soggy quill as it recites an epic riverlands ballad while the other two clap excitedly in rhythm!\n\n*"—And THEN the Clever Heron told the Greedy Crocodile, \'Open wider, cousin, or the moon won’t fit in your jaw!\'"* the lead Grodair trills happily, pausing for a theatrical breath. Its bright eyes flicker to your doorway: *"Oho! New listeners—or rude mud-stompers come to spoil the best stanza?!"*',
      startTurnId: 'turn-grodair-etiquette',
      returnNodeId: 's7-flooded-hall-hub',
      nextNodeId: 's7-grodairs-combat',
      turns: {
        'turn-grodair-etiquette': {
          id: 'turn-grodair-etiquette',
          speakerName: 'Lead Storyteller Grodair & Troupe',
          speakerRole: 'Whimsical River Fey · Flooded Study (G5)',
          text: 'All three Grodairs coil their bright water-spouting tentacles attentively—if you barge in aggressively they will blast the room in fury, yet polite Folklorist manners could win extraordinary allies!',
          options: [
            {
              id: 'opt-grodair-tall-tails',
              label: '[Tall Tails Champion!] Bow deeply at the pause, applaud the Clever Heron stanza, and offer your winning Golden Crane tale in exchange!',
              tone: 'Storyteller',
              requiresFlag: 's5_tall_tails_complete',
              skill: 'performance',
              dc: 19,
              setsFlag: 's7_grodairs_befriended',
              nextTurnId: 'turn-grodair-lore',
              outcomes: {
                criticalSuccess:
                  'All three Grodairs erupt into ecstatic whistling jets of sparkling water! "OH!! REAL FOLKLORISTS!! Better than those dreadful dry hissing snakes upstairs who NEVER clap on beat! Come splash with us—we have secrets to trade for that magnificent verse!"',
                success:
                  'The Grodairs beam with delight, lowering their tentacles completely and waving you warmly beside the floating desk!',
                failure:
                  'Your timing slips half a beat, leaving the Grodairs tilting their snouts—give them a courteous second bow or prepare for splashing!',
              },
            },
            {
              id: 'opt-grodair-polite',
              label: '[Polite Etiquette] Wait patiently for the stanza to finish, lower your weapons, and ask permission to share a river-story of your own.',
              tone: 'Respectful',
              skill: 'diplomacy',
              dc: 22,
              setsFlag: 's7_grodairs_befriended',
              nextTurnId: 'turn-grodair-lore',
              outcomes: {
                criticalSuccess:
                  'The lead Grodair bows so low its snout dips beneath the water with joyful bubbles! "Finally—polite visitors in this flooded palace! Put away your blades, scholars, and trade a secret for a story!"',
                success:
                  'Your gracious manners completely disarm the three fey! They splash cheerfully aside and invite you to trade news.',
                failure:
                  'Offended by an accidental clumsy interruption—"You stepped right on the moral twist!! Boooo!"—all three Grodairs rear up spraying pressurized water!',
              },
            },
            {
              id: 'opt-grodair-sense-motive',
              label: '[Sense Motive/Nature] Watch how the Grodairs glance irritably at the ceiling—are they loyal to Salathar or just crashing in his floodwater?',
              topicTag: 'Sense Motive',
              skill: 'nature',
              dc: 20,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's7_grodair_mood_read',
              outcomes: {
                criticalSuccess:
                  'Zero loyalty to the serpents! They swam in through the breached canal wall purely for the marvelous indoor acoustics and loathe the joyless snakes upstairs—flatter their craft and they’ll spill everything!',
                success:
                  'They clearly despise the stiff, rude occupants upstairs and are far more interested in good stories than fighting.',
                failure:
                  'With river fey, whimsy and sudden temper sit hair-thin apart—tread courteously!',
              },
            },
            {
              id: 'opt-grodair-nature-offer',
              label: '[Nature/Fey Lore] Address them in rhythmic First-River courtesy and vow to let their stanza finish untouched before you speak a word!',
              tone: 'Gentle',
              skill: 'nature',
              dc: 21,
              setsFlag: 's7_grodairs_befriended',
              nextTurnId: 'turn-grodair-lore',
              outcomes: {
                criticalSuccess:
                  'The three Grodairs trill in delighted three-part harmony! "Manners worthy of the Old River! Pull up a floating stool, Sunbough friends!"',
                success:
                  'Honoring old river-fey protocol wins immediate smiles and relaxed tentacles all around the bobbing desk.',
                failure:
                  'Your archaic phrasing sounds slightly stiff to modern canal fey—they splash skeptically as they judge your next move.',
              },
            },
            {
              id: 'opt-grodair-society-ballad',
              label: '[Society] Recognize the classic Kafira Clever Heron folktale and chime in on the traditional chorus refrain right on beat!',
              tone: 'Clever',
              skill: 'society',
              dc: 21,
              setsFlag: 's7_grodairs_befriended',
              nextTurnId: 'turn-grodair-lore',
              outcomes: {
                criticalSuccess:
                  'The smallest Grodair leaps three feet out of the turquoise water cheering! "THEY KNOW THE THIRD VERSE!! Oh, best night since the floodgates broke!"',
                success:
                  'Hitting the traditional Kafira refrain on cue wins warm applause and an eager invitation to trade manor secrets!',
                failure:
                  '"No, no, the heron steals the MOON, not the mango!!" the lead Grodair groans, bristling indignantly!',
              },
            },
            {
              id: 'opt-grodair-attack',
              label: 'Skip the fey games and clear the flooded study by force!',
              tone: 'Direct',
              nextTurnId: 'turn-grodair-verdict',
              outcomes: {
                success:
                  'Screeching indignantly at your rudeness, all three Grodairs unleash surging water-jets across the study!',
              },
            },
          ],
        },

        'turn-grodair-lore': {
          id: 'turn-grodair-lore',
          speakerName: 'Grodair Storytelling Circle',
          speakerRole: 'River Fey · Flooded Study (G5)',
          text: 'The lead Grodair studies your cohort across the bobbing mahogany desk. If your stanza or courtesy won their hearts, it presses a shimmering **River-Fey Story-Pearl** into your palm and shares two priceless manor secrets: the giant **River-Leviathan** in the **Ballroom (G6)** will swim right out the eastern breach chasing a **floating talking-drum** from **G7**, and the **real Mayor** is locked inside the **northeast red-bed room (G10)** while the impostor argues with himself in front of the **G11** mirror!',
          options: [
            {
              id: 'opt-grodair-ask-drum',
              label: '[Investigate] Ask what rhythm the Ballroom River-Leviathan loves best on those talking drums in G7!',
              topicTag: 'Leviathan Tip',
              requiresFlag: 's7_grodairs_befriended',
              stayOnTurn: true,
              setsFlag: 's7_leviathan_rhythm_tip',
              outcomes: {
                success:
                  'The lead Grodair drums two slow thumps and one bright slap on the floating desk: "Slow canal boatman’s pulse! Too fast and the big brute snaps—steady and warm, and it’ll follow that drum straight down the river!"',
              },
            },
            {
              id: 'opt-grodair-ask-salathar',
              label: '[Investigate] Ask what they overheard the impostor Mayor shouting at his mirror upstairs in Room G11!',
              topicTag: 'Mirror-Tongue Clue',
              requiresFlag: 's7_grodairs_befriended',
              stayOnTurn: true,
              setsFlag: 's7_grodair_mirror_tip',
              outcomes: {
                success:
                  'All three Grodairs giggle behind their tentacles: "He argues with HIMSELF! One minute hissing about some spicy glowing bug-egg, the next scolding phantom guests about Kafira’s canal paving! Poor mad snake forgot which skin is really his!"',
              },
            },
            {
              id: 'opt-grodair-part-friends',
              label: 'Thank the Grodairs warmly, accept their Story-Pearl, and promise to send High Chronicler Sefu to swap tales once the snakes are gone!',
              requiresFlag: 's7_grodairs_befriended',
              concludesConversation: true,
              setsFlag: 's7_g5_resolved',
              choice: {
                id: 's7_grodairs_outcome',
                value: 'befriended',
                summary: 'Respected Folklorist etiquette to befriend the three Grodairs, winning their Story-Pearl and vital secrets about the River-Leviathan and Asani.',
                traits: ['eloquent', 'peaceful'],
              },
              outcomes: {
                success:
                  'All three Grodairs cheer happily as you wade peacefully back into the grand hall—armed with priceless tactical intel and a full 80 XP Folklorist triumph! (Room G5 Resolved!)',
              },
            },
            {
              id: 'opt-grodair-ruffled-fight',
              label: 'Raise your guard as the ruffled Grodairs refuse to hear another word and charge!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Pressurized jets of turquoise water surge across the flooded study!',
              },
            },
          ],
        },

        'turn-grodair-verdict': {
          id: 'turn-grodair-verdict',
          speakerName: 'Flooded Study (G5)',
          speakerRole: 'Interrupted Story-Circle',
          text: 'Floating parchments swirl wildly across the flooded study floor as the offended Grodairs close in!',
          options: [
            {
              id: 'opt-grodair-fight-nonlethal',
              label: 'Drive the offended river fey back out the western breach with restrained nonlethal force!',
              tone: 'Restrained',
              concludesConversation: true,
              outcomes: {
                success:
                  'You angle your stances to herd the splashing fey back into the outer canal without lethal harm!',
              },
            },
            {
              id: 'opt-grodair-fight-go',
              label: 'Defend yourselves against the furious river fey!',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'Jets of turquoise water erupt across the overturned study desk!',
              },
            },
          ],
        },
      },
    },

    's7-grodairs-combat': {
      id: 's7-grodairs-combat',
      type: 'combat',
      title: 'Fey River-Beasts of the Flooded Kitchen',
      location: 'Flooded Manor · Study & Kitchen (G5)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorKitchenGrodairs),
      victoryFlag: 's7_g5_resolved',
      victoryNarration:
        'Driven splashing back through the western canal breach, the ruffled Grodairs retreat into the outer ring—leaving behind their glistening Story-Pearl atop the overturned desk. (Room G5 Cleared!)',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-flooded-hall-hub',
    },

    // ── G6-G7: BALLROOM GBAHLI & FLOATING MUSICAL DISTRACTION ────────────────

    's7-ballroom-approach': {
      id: 's7-ballroom-approach',
      type: 'exploration',
      title: 'The Flooded Ballroom & Musicians’ Chamber (G6–G7)',
      location: 'Flooded Manor · Eastern Flooded Wing',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'short_only',
      narration:
        'A colossal, moss-backed river predator—a **River-Leviathan**—glides silently beneath the churning turquoise flood of the **Ballroom (G6)**, occasionally nudging a bobbing bronze tambourine with surprising delicacy! Just north through an open arch lies the **Musicians’ Chamber (G7)**, where two huge resonant **river-hide talking drums** float near the concealed eastern servants’ stairwell leading up toward Room G10.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Float and play a resonant talking drum from G7 to lure the music-loving River-Leviathan clear—or prepare to battle it directly!',
      hotspots: [
        {
          id: 'hs-s7-float-drum',
          label: 'Beat & Float a Talking Drum from G7 to Distract the River-Leviathan',
          description:
            'Tap a warm, steady river-rhythm on the floating hide drum and push it smoothly toward the eastern canal breach so the fascinated River-Leviathan follows it right out of the ballroom!',
          skill: 'performance',
          dc: 22,
          timeMinutes: 10,
          setFlagOnSuccess: 's7_leviathan_distracted',
          lootFound: {
            name: 'Resonant River-Hide Talking Drum & Secret Stair Access',
            gpValue: 120,
            description: 'Lured the music-loving River-Leviathan harmlessly clear of the ballroom and unlocked the secret eastern stairs.',
          },
          outcomes: {
            criticalSuccess:
              'Magnificent rhythm! The gigantic River-Leviathan pops its armored snout happily above the waterline, swims eagerly after the booming floating drum straight out through the eastern garden breach, and leaves BOTH the Ballroom and the secret servants’ stairwell completely wide open! (Full 80 XP Bypass!)',
            success:
              'Captivated by the deep resonant pulse, the River-Leviathan glides smoothly toward the eastern garden breach chasing the drum—giving your cohort safe passage without a single bite!',
            failure:
              'A sharp splash startles the colossal predator—jaws snap wide as the River-Leviathan surges straight across the flooded ballroom toward you!',
          },
        },
        {
          id: 'hs-s7-secret-stair',
          label: 'Locate the Concealed Servants’ Stairwell Behind G7',
          description:
            'Inspect the panelled northeastern wall behind the floating instrument crates.',
          checkAction: 'seek',
          dc: 21,
          timeMinutes: 5,
          setFlagOnSuccess: 's7_secret_stair_found',
          outcomes: {
            success:
              'Click! A watertight cedar panel slides open, revealing dry stone stairs climbing straight up along the eastern edge toward the locked red-bedded chamber (G10)!',
            failure:
              'The swirling floodwater hides the lower molding seam for now.',
          },
        },
      ],
      returnNodeId: 's7-flooded-hall-hub',
      nextNodeId: 's7-leviathan-combat',
      nextLabel: 'Confront the Apex River-Leviathan in the Flooded Ballroom',
    },

    's7-ballroom-bypass-wrap': {
      id: 's7-ballroom-bypass-wrap',
      type: 'conversation',
      title: 'Ballroom Cleared by Talking-Drum Rhythm',
      location: 'Flooded Manor · Musicians’ Chamber (G7)',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'short_only',
      introNarration:
        'Booming steadily across the turquoise floodwater, the floating river-hide talking drum bobs smoothly out through the eastern garden breach—and the colossal **River-Leviathan** glides eagerly right behind it, nudging the wooden rim like an overgrown river pup!\n\nWithout a drop of blood spilled, both the eastern Ballroom (G6) and the concealed dry stairwell behind the Musicians’ Chamber (G7) stand completely clear for your cohort.',
      startTurnId: 'turn-s7-drum-inspect',
      returnNodeId: 's7-flooded-hall-hub',
      nextNodeId: 's7-flooded-hall-hub',
      turns: {
        'turn-s7-drum-inspect': {
          id: 'turn-s7-drum-inspect',
          speakerName: 'Musicians’ Chamber (G7)',
          speakerRole: 'Secret Servants’ Stairwell Uncovered',
          text: 'With the colossal predator happily paddling down the garden canal after the booming drum, the concealed servants’ latch behind the carved cedar acoustic panel stands dry and unguarded.',
          options: [
            {
              id: 'opt-s7-drum-listen-stairs',
              label: 'Press an ear to the dry stairwell panel to gauge the voices above in Room G10.',
              tone: 'Cautious',
              nextTurnId: 'turn-s7-drum-done',
              outcomes: {
                success:
                  'Muffled pacing drifts down from the northeast bedchamber—someone is locked inside G10 while harsh sibilant murmurs echo from the central council table (G8)!',
              },
            },
            {
              id: 'opt-s7-drum-salvage-case',
              label: 'Secure the spare river-hide talking drum and wedge the eastern garden breach shut behind the beast.',
              tone: 'Practical',
              nextTurnId: 'turn-s7-drum-done',
              outcomes: {
                success:
                  'You lash the heavy cedar shutters across the breach so the River-Leviathan cannot wander back in while your cohort ascends.',
              },
            },
            {
              id: 'opt-s7-drum-check-crates',
              label: '[Perception/Crafting] Search the bobbing instrument crates for waterproof notes or civic supplies.',
              topicTag: 'Search Wing',
              checkAction: 'seek',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's7_music_crates_checked',
              outcomes: {
                success:
                  'Tucked inside a waxed lute-case sits a dry spare key to the eastern garden willow gate and two tonic vials—making any rescue of Magistrate-Mayor Asani twice as smooth!',
                failure:
                  'Only waterlogged sheet music and brass cymbal straps bob inside the open crates.',
              },
            },
            {
              id: 'opt-s7-drum-mark-escape',
              label: '[Tactics] Prop the concealed stairwell latch cleanly with a wooden wedge so an evacuee can slip out in total silence.',
              tone: 'Clever',
              nextTurnId: 'turn-s7-drum-done',
              outcomes: {
                success:
                  'The cedar panel swings smoothly on oiled hinges—a silent dry escape ladder leading directly from G10 down to the garden canal!',
              },
            },
          ],
        },
        'turn-s7-drum-done': {
          id: 'turn-s7-drum-done',
          speakerName: 'Eastern Flooded Wing (G6–G7)',
          speakerRole: 'River-Leviathan Harmlessly Redirected',
          text: 'Only gentle turquoise ripples remain around the floating instrument crates as the eastern wing falls peacefully quiet.',
          options: [
            {
              id: 'opt-s7-drum-finish',
              label: 'Return to the Grand Hall ready to breach the dry northern suite (80 XP Bypass)!',
              tone: 'Focused',
              concludesConversation: true,
              setsFlag: 's7_g6_resolved',
              choice: {
                id: 's7_leviathan_outcome',
                value: 'distracted_by_drum',
                summary: 'Lured the music-loving River-Leviathan harmlessly out of the Flooded Ballroom using a floating river-hide talking drum.',
                traits: ['clever', 'peaceful'],
              },
              outcomes: {
                success:
                  'Room G6–G7 cleared cleanly—and your cohort earned a full 80 XP tactical bypass!',
              },
            },
            {
              id: 'opt-s7-drum-signal-ayo',
              label: 'Flash a brief lantern acknowledgment toward Bell-Captain Ayo’s garden watch and regroup in G3!',
              tone: 'Coordinated',
              concludesConversation: true,
              setsFlag: 's7_g6_resolved',
              choice: {
                id: 's7_leviathan_outcome',
                value: 'distracted_and_signaled',
                summary: 'Redirected the Ballroom River-Leviathan harmlessly with a floating drum and confirmed the eastern extraction route with Ayo’s watch.',
                traits: ['clever', 'tactical'],
              },
              outcomes: {
                success:
                  'Two faint blue flickers answer from the canal willows—extraction is standing by as you finish clearing G6–G7 for a full 80 XP bypass!',
              },
            },
          ],
        },
      },
    },

    's7-leviathan-combat': {
      id: 's7-leviathan-combat',
      type: 'combat',
      title: 'Apex River-Leviathan of the Flooded Ballroom',
      location: 'Flooded Manor · Eastern Ballroom (G6)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorBallroomLeviathan),
      victoryFlag: 's7_g6_resolved',
      victoryNarration:
        'With the massive River-Leviathan finally driven back out through the breached eastern wall into the canal, you salvage the resonant river-hide talking drum from Room G7 and uncover the dry secret eastern stairwell!',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-flooded-hall-hub',
    },

    // ── G8: RAISED DRY NORTHERN MEETING HALL ─────────────────────────────────

    's7-upper-meeting-combat': {
      id: 's7-upper-meeting-combat',
      type: 'combat',
      title: 'Dweomercat & Serpent Cabal of the Dry Hall',
      location: 'Flooded Manor · Raised Meeting Hall (G8)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorUpperMeeting),
      victoryFlag: 's7_g8_cleared',
      victoryNarration:
        'Quiet returns to the dry marble Meeting Hall around the round council table! From the defeated Venom-Caller’s belt you seize two game-changing items:\n\n1. **A Heavy Bronze Bedroom Key** labeled *"Asani — G10"* (unlocking the northeast chamber where the real Magistrate-Mayor is held!).\n2. **A Locked Iron Serpentfolk Journal**, whose decoded margins expose why the entire conspiracy invaded Kafira: **Salathar ("The Mirror-Tongue")** is hunting an ultra-corrosive insect relic—**"The Caustic Egg"**—kept secretly inside **Instructor Koride’s** domed lab on Sunbough Island!',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-guest-room-combat',
    },
    's7-guest-room-combat': {
      id: 's7-guest-room-combat',
      type: 'combat',
      title: 'Two Bored Venom Callers',
      location: 'Flooded Manor · Raised Meeting Hall (G8)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorGuestRoom),
      victoryFlag: 's7_guest_room_cleared',
      victoryNarration:
        'On the desk lie the mayor’s own notes about the city council and a journal bound in locked metal. The journal starts out in a spiky, foreign hand. By the last page it could be Asani’s own.',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-flooded-hall-hub',
    },

    // ── G10: RESCUING THE SUSPICIOUS REAL MAGISTRATE-MAYOR ASANI ─────────────

    's7-asani-guards-combat': {
      id: 's7-asani-guards-combat',
      type: 'combat',
      title: 'The Mayor’s Jailers',
      location: 'Flooded Manor · Northeast Locked Chamber (G10)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorMayorGuards),
      victoryFlag: 's7_asani_guards_beaten',
      victoryNarration:
        'With the last jailer down, a thin voice from behind the bed asks which of his own faces has come to visit him this time.',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-rescue-asani-parley',
    },

    's7-rescue-asani-parley': {
      id: 's7-rescue-asani-parley',
      type: 'conversation',
      title: 'Rescuing the Real Magistrate-Mayor Asani (G10)',
      location: 'Flooded Manor · Northeast Locked Chamber (G10)',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'short_only',
      introNarration:
        'Turning the bronze key in the northeast lock swings open a dry, tidy bedchamber with a crimson-draped bed and barred cedar shutters. Instantly, a heavy brass candlestick whistles past your ear and clangs off the doorframe! Standing defensively behind a mahogany chest—gaunt, rumpled, and blazing with fierce civic dignity—is the **true Magistrate-Mayor Asani**!\n\n"BACK OFF, YOU SCALY TRICKSTERS!!" Asani shouts hoarsely, gripping a broken chair leg. "Three times this week that mirror-faced snake sent illusions pretending to be rescue guards just to squeeze more civic passwords out of me! Stand right on that rug and prove you’re flesh-and-blood Sunbough Conversants!"',
      startTurnId: 'turn-asani-proof',
      returnNodeId: 's7-flooded-hall-hub',
      nextNodeId: 's7-flooded-hall-hub',
      turns: {
        'turn-asani-proof': {
          id: 'turn-asani-proof',
          speakerName: 'Magistrate-Mayor Asani',
          speakerRole: 'Imprisoned Civic Leader of Kafira (G10)',
          text: '"Talk fast! If you really serve Kafira alongside Bell-Captain Ayo and High Chronicler Sefu, tell me something NO serpentfolk illusionist would ever bother knowing!"',
          options: [
            {
              id: 'opt-asani-chime-proof',
              label: '[Diplomacy] Ring your bronze Chime-Ringer token, show your spirit masks, and recount how your cohort repaired Amadi’s levee and saved Kafira’s buskers!',
              tone: 'Sincere',
              skill: 'diplomacy',
              dc: 19,
              setsFlag: 's7_asani_convinced',
              nextTurnId: 'turn-asani-secret',
              outcomes: {
                criticalSuccess:
                  'Asani drops the chair leg with a trembling sigh of overwhelming relief! "Master Potter Amadi’s kiln levee... AND my own Chime-Ringers’ bronze tone! Thank the river-winds—REAL Sunbough Conversants! Come here quickly before Salathar hears us!"',
                success:
                  'Seeing genuine canal mud on your boots and hearing the exact names of Kafira’s artisans convinces Asani completely!',
                failure:
                  'Still wary, Asani steps forward to poke your shoulder with the chair leg—then exhales laughing when you don’t dissolve into illusion mist!',
              },
            },
            {
              id: 'opt-asani-kriki-proof',
              label: '[Direct Proof] Explain that Kriki (Lady Frog-Foot) testified under protective custody—and hold up Woodcarver Gona’s side-gate key!',
              tone: 'Direct',
              nextTurnId: 'turn-asani-secret',
              setsFlag: 's7_asani_convinced',
              outcomes: {
                success:
                  'Asani’s eyes widen in disbelief: "You turned Lady Frog-Foot alive AND saved old Gona?! No serpent spy in creation could ever invent that!"',
              },
            },
            {
              id: 'opt-asani-sense-motive',
              label: '[Sense Motive] Study Asani’s trembling hands and barred shutters—gauge how Salathar’s illusion tricks have been wearing him down.',
              topicTag: 'Sense Motive',
              dc: 20,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's7_asani_state_read',
              outcomes: {
                criticalSuccess:
                  'Salathar didn’t merely lock him away—the impostor kept interrogating him with phantom rescues to harvest Kafira’s civic trivia! Tangible warmth, real food/water, or specific neighborhood details will shatter his doubt instantly!',
                success:
                  'Beneath his fierce posture, Asani is starving for proof that real friends from Kafira finally breached the manor.',
                failure:
                  'His eyes dart suspiciously across every shadow in the doorframe, braced for another illusion.',
              },
            },
            {
              id: 'opt-asani-medicine-aid',
              label: '[Medicine] Set down a fresh Sunbough honey-water canteen and clean herbal lint—real warmth and real water no serpent illusion can fake!',
              tone: 'Compassionate',
              skill: 'medicine',
              dc: 19,
              setsFlag: 's7_asani_convinced',
              nextTurnId: 'turn-asani-secret',
              outcomes: {
                criticalSuccess:
                  'Asani catches the cool canteen, takes one cautious sip of sweet Sunbough spiced honey-water, and nearly sags with relief: "Real ginger-honey from the Collegium kitchens... illusions never get the spice right! Thank you, friends!"',
                success:
                  'Real water and gentle medical care melt his defenses completely as he lowers the broken chair leg.',
                failure:
                  'He sniffs the canteen suspiciously before tasting it—then nods apologetically and beckons you inside.',
              },
            },
            {
              id: 'opt-asani-society-oath',
              label: '[Society] Recite Kafira’s municipal canal-charter oath and name his favorite quiet terrace overlooking the Golden Crane!',
              tone: 'Scholarly',
              skill: 'society',
              dc: 20,
              setsFlag: 's7_asani_convinced',
              nextTurnId: 'turn-asani-secret',
              outcomes: {
                success:
                  'A genuine, warm laugh breaks across Asani’s gaunt face: "Nobody outside the inner ward council knows where I drink evening tea—you truly ARE Sefu’s finest Conversants!"',
                failure:
                  'Though you stumble on one archaic clause, your earnest familiarity with Kafira’s wards convinces him you’re no illusion.',
              },
            },
          ],
        },

        'turn-asani-secret': {
          id: 'turn-asani-secret',
          speakerName: 'Magistrate-Mayor Asani',
          speakerRole: 'Freed Magistrate-Mayor of Kafira',
          text: 'Asani grips your sleeve urgently and whispers the decisive weakness of **Salathar the Mirror-Tongue**:\n\n**"Listen closely!! That creature has studied my speeches, worn my face, and ruled my city so obsessively for months that his mind is fracturing! When he locks himself inside the northern suite (G11) hosting imaginary gala guests, he suffers bouts of *Confuse Identity*—genuinely forgetting whether he is Salathar the Serpentfolk Mastermind OR Magistrate-Mayor Asani! If you challenge his civic vows, name the people of Kafira he claims to love, and shatter his mirror-illusion to his face, his psychic focus will crack wide open!"**',
          options: [
            {
              id: 'opt-asani-ask-memories',
              label: '[Arm Yourselves!] Ask Magistrate-Mayor Asani for three intimate personal memories—names, habits, and his exact inaugural vow—to shatter Salathar’s persona!',
              topicTag: 'Identity Ammunition',
              stayOnTurn: true,
              setsFlag: 's7_asani_memories_armed',
              outcomes: {
                success:
                  'Asani whispers rapidly: "First, I never wear gilded rings on my left thumb because of an old boat-oar scar. Second, I secretly wept during last year’s Tall Tails ballad about the orphaned heron. Third, my inaugural vow ended with *‘Every bridge stands only as strong as its smallest stone.’* Throw those straight in his face!"',
              },
            },
            {
              id: 'opt-asani-ask-egg',
              label: '[Investigate] Ask if Salathar ever let slip why his Coil masters are so obsessed with Instructor Koride’s Caustic Egg.',
              topicTag: 'Caustic Egg',
              stayOnTurn: true,
              setsFlag: 's7_asani_egg_heard',
              outcomes: {
                success:
                  'Asani frowns darkly: "Once, while pacing outside my door, he muttered that whoever wakes the *amber hive-queen sleeping inside that acid shell* can humble Sunbough’s five Houses in a single season! You MUST confront Instructor Koride the moment he falls!"',
              },
            },
            {
              id: 'opt-asani-escort-secret',
              label: '[Secret Stair Extraction] Guide Magistrate-Mayor Asani quietly down the concealed eastern stairwell behind G7 to Bell-Captain Ayo’s waiting skiff—then march on Room G11!',
              tone: 'Tactical',
              concludesConversation: true,
              setsFlag: 's7_asani_rescued',
              choice: {
                id: 's7_asani_rescue',
                value: 'secret_stair_extraction',
                summary: 'Extracted real Magistrate-Mayor Asani safely via the concealed eastern stairwell and armed your cohort to trigger Salathar’s Confuse Identity crisis.',
                traits: ['heroic', 'tactical'],
              },
              outcomes: {
                success:
                  'Asani slips dry and unseen straight into Bell-Captain Ayo’s waiting canal skiff, leaving his heavy gold Mayor’s Signet in your palm—now Salathar’s fatal psychic flaw is yours to shatter in Room G11!',
              },
            },
            {
              id: 'opt-asani-escort',
              label: 'Guide Magistrate-Mayor Asani safely to the southern perimeter watch—and march straight on Room G11!',
              tone: 'Heroic',
              concludesConversation: true,
              setsFlag: 's7_asani_rescued',
              choice: {
                id: 's7_asani_rescue',
                value: 'rescued_and_briefed',
                summary: 'Rescued real Magistrate-Mayor Asani from G10 and learned how to trigger Salathar’s fatal Confuse Identity crisis.',
                traits: ['heroic', 'perceptive'],
              },
              outcomes: {
                success:
                  'Magistrate-Mayor Asani slips safely toward the garden watch, blessing your cohort with his Mayor’s Signet—now Salathar’s fatal psychic flaw is yours to exploit in Room G11!',
              },
            },
          ],
        },
      },
    },

    // ── G11 CLIMAX: SALATHAR THE MIRROR-TONGUE (CONFUSE IDENTITY!) ───────────

    's7-salathar-parley': {
      id: 's7-salathar-parley',
      type: 'conversation',
      title: 'The Illusory Gala of Salathar the Mirror-Tongue (G11)',
      location: 'Flooded Manor · Northern Illusory Suite (G11)',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
      restAvailability: 'none',
      introNarration:
        'Swinging wide the double mahogany doors to **Room G11** reveals a breathtaking—and deeply unsettling—mirage! Though the grand northern hall is bare save for a roaring hearth, two gilded armchairs, and a giant leopard-pelt rug, shimmering illusory party-goers in silk gala robes clink phantom wineglasses while invisible harps play!\n\nStanding before the hearth mirror wearing **Magistrate-Mayor Asani’s** immaculate ceremonial sash, **Salathar the Mirror-Tongue** turns smoothly with a dazzling smile—only for his golden serpent eyes to flicker vertically behind the illusion! *"Ah! My favorite Sunbough Conversants! Welcome to Kafira’s Victory Gala—why look so grim when our beloved canals have never shone brighter?!"*',
      startTurnId: 'turn-salathar-1',
      returnNodeId: 's7-salathar-combat',
      nextNodeId: 's7-salathar-combat',
      turns: {
        'turn-salathar-1': {
          id: 'turn-salathar-1',
          speakerName: 'Salathar the Mirror-Tongue ("Magistrate-Mayor Asani")',
          speakerRole: 'Serpentfolk Mastermind · Fractured Persona (G11)',
          text: 'He raises a shimmering illusory goblet toward an empty chair: *"Come, join our toast to Kafira’s prosperity—wait... no, NO, why am I toasting warm-bloods?! I am... I am the Magistrate-Mayor! No—the Caustic Egg belongs to the Coil!!"* His face ripples violently between Asani’s dignified features and sleek emerald serpent scales!',
          options: [
            {
              id: 'opt-salathar-confuse-identity',
              label: '[Exploit Confuse Identity!] Hold up the real Mayor’s Signet and challenge him on Kafira’s civic oaths—force Asani’s stolen pride to collide with Salathar’s serpent schemes!',
              topicTag: 'Confuse Identity',
              requiresFlag: 's7_asani_rescued',
              skill: 'diplomacy',
              dc: 22,
              setsFlag: 's7_salathar_shaken',
              nextTurnId: 'turn-salathar-mirror-break',
              outcomes: {
                criticalSuccess:
                  'DEVASTATING PSYCHIC BACKLASH!! Salathar clutches both temples screaming as his entire illusory gala shatters into glittering dust! "Wait—if Asani is free, then WHO signed the levee repairs?! Who wept at the Tall Tails ballad?! GET OUT OF MY HEAD, ASANI!!" His fractured concentration leaves him staggered and off-balance!',
                success:
                  'Salathar recoils sharply as the phantom harp strings snap! "Stop speaking his name!! I perfected his voice—I AM better at governing Kafira than he ever was—NO!!"',
                failure:
                  'With a furious hiss, Salathar forces his illusion mask back into place, yet his eyes still twitch erratically!',
              },
            },
            {
              id: 'opt-salathar-asani-memories',
              label: '[Asani’s Memories!] Point to his unscarred left thumb and quote Asani’s private inaugural vow—ask why a cold-blooded Coil spy cried at the Tall Tails heron ballad!',
              topicTag: 'Personal Fracture',
              requiresFlag: 's7_asani_memories_armed',
              skill: 'diplomacy',
              dc: 20,
              setsFlag: 's7_salathar_shaken',
              nextTurnId: 'turn-salathar-mirror-break',
              outcomes: {
                criticalSuccess:
                  'DIRECT HIT TO HIS SPLITTING MIND!! Salathar stares down at his smooth left thumb in horror as half his illusion melts off! "No—the boat-oar scar—I REMEMBER the river splinters!! Why does a serpent remember crying at a heron poem?! STOP!!" His mirror-magic fractures completely!',
                success:
                  'Hearing Asani’s exact private words makes Salathar stagger back against the gilded armchair, his phantom guests flickering like dying candles!',
                failure:
                  'He hisses furiously—"Trinket gossip from a caged old man!"—yet his left hand twitches compulsively behind his back!',
              },
            },
            {
              id: 'opt-salathar-sense-motive',
              label: '[Sense Motive/Occultism] Read the fractured mental resonance binding his gala illusion and expose the Caustic Egg journal from Room G8!',
              topicTag: 'Caustic Egg',
              skill: 'occultism',
              dc: 22,
              isSecret: true,
              setsFlag: 's7_salathar_shaken',
              nextTurnId: 'turn-salathar-mirror-break',
              outcomes: {
                success:
                  'You name the **Caustic Egg** inside Instructor Koride’s dome aloud—and Salathar’s polished civic posture snaps like dry reeds! "My iron journal!! You raided my council hall?! That relic was meant to awaken a new age—not sit pickled in some timid lecturer’s jar!"',
                failure:
                  'Salathar laughs coldly as his disguise peels away completely, revealing towering emerald scales and twin venomous blades!',
              },
            },
            {
              id: 'opt-salathar-performance-mirror',
              label: '[Performance] Step smoothly into his phantom gala raising an imaginary toast to "the Greatest Mayor Kafira Never Elected"—turning his own theater into a psychic snare!',
              tone: 'Storyteller',
              skill: 'performance',
              dc: 22,
              setsFlag: 's7_salathar_shaken',
              nextTurnId: 'turn-salathar-mirror-break',
              outcomes: {
                criticalSuccess:
                  'Pure Folklorist mastery! Salathar instinctively bows to your mocking ovation—then shrieks in fury as he realizes he just thanked Sunbough scholars in Asani’s voice! Half the phantom ballroom shatters in blue sparks!',
                success:
                  'Caught mid-bow between villainous grandeur and civic pride, Salathar loses control of his invisible harpists as the room fractures!',
                failure:
                  '"Mock my gala, little bards?! Watch how real fangs finish the song!"',
              },
            },
            {
              id: 'opt-salathar-society-quiz',
              label: '[Society] Fire rapid municipal questions—Potter Amadi’s levee permits, Uba’s guild audit, Chime-Ringer charters—trapping him between civic duty and Coil sabotage!',
              tone: 'Scholarly',
              skill: 'society',
              dc: 22,
              setsFlag: 's7_salathar_shaken',
              nextTurnId: 'turn-salathar-mirror-break',
              outcomes: {
                success:
                  'Salathar starts answering instinctively—"Amendment Four clearly grants Potter Amadi emergency silt-funds—WAIT, NO, I ordered the acid poured!!"—his own mind snarling on the contradiction!',
                failure:
                  '"Bureaucratic gnats!!" Salathar roars, sweeping his shimmering goblet clean off the hearth!',
              },
            },
            {
              id: 'opt-salathar-intimidation-unmask',
              label: '[Intimidation] Step cleanly onto the leopard-pelt rug and name every ally who defied him—Furnace-Pot Uba, Kriki, Woodcarver Gona, and Kafira itself!',
              tone: 'Bold',
              skill: 'intimidation',
              dc: 23,
              setsFlag: 's7_salathar_shaken',
              nextTurnId: 'turn-salathar-mirror-break',
              outcomes: {
                success:
                  'Every name lands like a hammer blow! Salathar’s golden pupils narrow in stunned fury—"Frog-Foot betrayed me?! Uba laid down his pots?! No—Kafira was MINE to shape!"',
                failure:
                  'Salathar bares twin dripping fangs with a chilling smile: "Then you’ve gathered all my loose ends neatly into one room!"',
              },
            },
          ],
        },

        'turn-salathar-mirror-break': {
          id: 'turn-salathar-mirror-break',
          speakerName: 'Salathar the Mirror-Tongue (Fracturing)',
          speakerRole: 'Confuse Identity Crisis · Hearth Mirror (G11)',
          text: 'Staggering back against the gilded hearth mirror, Salathar stares wildly at two conflicting reflections—on the left, **Magistrate-Mayor Asani** in white silk; on the right, a coiled **emerald serpentfolk archmage**! *"Shut up! BOTH of you shut up!"* he gasps, clutching his mirror-staff with trembling claws. *"I built the levee repairs... no, I flooded this house to hide the Egg’s trail... which one of us is standing in this room?!"*',
          options: [
            {
              id: 'opt-salathar-mirror-empathy',
              label: '[Diplomacy · Appeal to Asani’s Pride] "You wore a good man’s mask so long it taught you what Kafira deserves—put down the staff before you hurt the city you tried to rule!"',
              tone: 'Empathetic',
              skill: 'diplomacy',
              dc: 22,
              setsFlag: 's7_salathar_identity_cracked',
              nextTurnId: 'turn-salathar-2',
              choice: {
                id: 's7_salathar_climax_tactic',
                value: 'appealed_to_stolen_conscience',
                summary: 'Appealed directly to the civic pride Salathar absorbed from Magistrate-Mayor Asani, deepening his Confuse Identity fracture.',
                traits: ['empathetic', 'perceptive'],
              },
              outcomes: {
                criticalSuccess:
                  'Salathar’s knees buckle as a choking sob tears from his scaly throat—"Kafira’s lanterns really ARE beautiful from the balcony..."—shattering his psychic focus completely right before his serpent instinct surges back!',
                success:
                  'Your quiet words cut straight through his arrogance; his illusion flickers wildly as his two minds collide!',
                failure:
                  '"Pity from Sunbough brats?! Never!" he snarls, smashing his mirror-staff against the hearthstone!',
              },
            },
            {
              id: 'opt-salathar-mirror-occult',
              label: '[Occultism · Invert the Mirage] Chant a counter-cadence that turns his own hearth-mirror illusion back inward—forcing him to hear every phantom guest accuse him!',
              tone: 'Arcane',
              skill: 'occultism',
              dc: 22,
              setsFlag: 's7_salathar_identity_cracked',
              nextTurnId: 'turn-salathar-2',
              choice: {
                id: 's7_salathar_climax_tactic',
                value: 'inverted_gala_illusion',
                summary: 'Turned Salathar’s illusory gala guests against him with occult counter-resonance.',
                traits: ['clever', 'scholarly'],
              },
              outcomes: {
                criticalSuccess:
                  'Every shimmering gala guest turns in unison pointing accusing fingers at the hearth—"IMPOSTOR! SNAKE! TRAITOR!" Salathar screams as his own magic reels back into his skull!',
                success:
                  'The phantom violinists screech out of tune as his illusion collapses inward in blinding silver sparks!',
                failure:
                  'Salathar snaps his claws, dismissing the phantom crowd with a sharp hiss of arcane static!',
              },
            },
            {
              id: 'opt-salathar-mirror-deception',
              label: '[Deception · False Coil Recall] Bluff smoothly: "Your Coil superiors already wrote you off as compromised—they sent us your iron journal to clean up a broken asset!"',
              tone: 'Sly',
              skill: 'deception',
              dc: 22,
              setsFlag: 's7_salathar_identity_cracked',
              nextTurnId: 'turn-salathar-2',
              choice: {
                id: 's7_salathar_climax_tactic',
                value: 'coil_betrayal_bluff',
                summary: 'Convinced Salathar his own serpentfolk superiors had disowned him, shattering his composure before combat.',
                traits: ['cunning', 'bold'],
              },
              outcomes: {
                criticalSuccess:
                  'Paranoia strikes pure gold! "DISOWNED?! After everything I bled for the Coil?!" Salathar’s eyes blaze erratically, abandoning careful spellwork in blind fury!',
                success:
                  'Doubt flickers visibly behind his vertical pupils—"No... the Coil wouldn’t hand over my cyphers..."—leaving him rattled!',
                failure:
                  '"Sloppy lie, scholars—the Coil sends venom, not gold-robed lecturers!"',
              },
            },
            {
              id: 'opt-salathar-mirror-arcana',
              label: '[Arcana · Crack the Focus] Target the shimmering emerald rune etched along his gilded hearth mirror to sever his illusion conduit!',
              tone: 'Tactical',
              skill: 'arcana',
              dc: 22,
              setsFlag: 's7_gala_dispelled',
              nextTurnId: 'turn-salathar-2',
              choice: {
                id: 's7_salathar_climax_tactic',
                value: 'shattered_mirror_focus',
                summary: 'Disrupted the gilded hearth-mirror rune anchoring Salathar’s illusory gala.',
                traits: ['tactical', 'scholarly'],
              },
              outcomes: {
                success:
                  'With a resonant chime, a jagged crack splits the hearth glass from floor to crown—starving his gala illusions of power!',
                failure:
                  'Arcane sparks rebound off the glass, warning Salathar just in time to shield his mirror-staff!',
              },
            },
            {
              id: 'opt-salathar-mirror-truth',
              label: '[Spirit Mask Contrast] Raise your own carved Sunbough spirit masks: "Our masks reveal who we strive to become—yours only hollow out who you were!"',
              tone: 'Principled',
              nextTurnId: 'turn-salathar-2',
              choice: {
                id: 's7_salathar_climax_tactic',
                value: 'sunbough_mask_philosophy',
                summary: 'Contrasted Sunbough’s honest spirit masks against Salathar’s hollow deceptions.',
                traits: ['principled', 'inspiring'],
              },
              outcomes: {
                success:
                  'The truth lands in dead silence beneath the crackling hearth—Salathar’s clawed grip tightens until his ceremonial sash rips cleanly in half!',
              },
            },
          ],
        },

        'turn-salathar-2': {
          id: 'turn-salathar-2',
          speakerName: 'Salathar the Mirror-Tongue (Unmasked)',
          speakerRole: 'Serpentfolk Mastermind · Final Climax',
          text: 'The last shimmering shreds of the false gala collapse around the hearth! Towering in glistening emerald scales with arcane lightning dancing across his fangs, Salathar hisses through a splitting headache: **"Enough masquerades!! Whether I wear the Mayor’s sash or my own ancient coils, Sunbough’s little Conversants end right here on this rug!"**',
          options: [
            {
              id: 'opt-salathar-press-fracture',
              label: '[Press the Fracture] "If any piece of you still believes you’re Kafira’s Mayor—lay down your mirror-staff and answer to the Chime-Ringers!"',
              topicTag: 'Final Appeal',
              stayOnTurn: true,
              setsFlag: 's7_salathar_identity_cracked',
              outcomes: {
                success:
                  'For one haunting heartbeat, Salathar’s clawed hand trembles atop the ceremonial sash—then a violent shudder rips through his scales: "NO! I am the Mirror-Tongue! Nobody takes the gala from ME!" His stance stays visibly frayed as battle begins!',
              },
            },
            {
              id: 'opt-salathar-arcana-dispel',
              label: '[Arcana] Focus your opening volley straight at the gilded hearth-mirror anchoring his residual illusions!',
              tone: 'Tactical',
              concludesConversation: true,
              setsFlag: 's7_gala_dispelled',
              outcomes: {
                success:
                  'Cracks spiderweb across the hearth glass as arcane sparks flare across Room G11!',
              },
            },
            {
              id: 'opt-salathar-nonlethal-vow',
              label: 'Signal your cohort to bring Salathar down alive if possible so Kafira’s courts expose the whole Coil cell!',
              tone: 'Principled',
              concludesConversation: true,
              outcomes: {
                success:
                  'With bronze chimes echoing faintly beyond the garden walls, you close ranks against the unmasked mastermind!',
              },
            },
            {
              id: 'opt-salathar-battle',
              label: 'Draw steel, raise your spirit masks, and end Salathar’s conspiracy once and for all!',
              tone: 'Heroic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Arcane lightning and steel collide across the northern hearth of the Flooded Manor!',
              },
            },
          ],
        },
      },
    },

    's7-salathar-combat': {
      id: 's7-salathar-combat',
      type: 'combat',
      title: 'Climax · Salathar the Mirror-Tongue',
      location: 'Flooded Manor · Northern Suite (G11)',
      restAvailability: 'none',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.manorBossSalathar),
      victoryFlag: 's7_salathar_defeated',
      victoryNarration:
        'With a final echoing hiss, **Salathar the Mirror-Tongue** crashes across the leopard-pelt rug—his illusion-woven mirror staff clattering harmlessly into the hearth ashes! From the roof parapet, you ring **Bell-Captain Ayo’s** bronze chime once, long and clear, and cheers erupt across Kafira’s moonlit canal bridges!\n\nYet one urgent reckoning remains before sunrise: the locked iron journal in your pack proved Salathar flooded an entire district hunting **Instructor Koride’s Caustic Egg** inside Sunbough Island!',
      allowPostCombatRecovery: true,
      nextNodeId: 's7-koride-confrontation',
    },

    // ── ORDEAL OF THE CAUSTIC EGG: CONFRONTING INSTRUCTOR KORIDE ─────────────

    's7-koride-confrontation': {
      id: 's7-koride-confrontation',
      type: 'conversation',
      title: 'The Ordeal of the Caustic Egg',
      location: 'The Sunbough Collegium · Instructor Koride’s Domed Lab',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
      restAvailability: 'full',
      introNarration:
        'Dawn light spills through the stained-glass canopy of **Instructor Koride’s** domed entomology hall. Behind three wards of reinforced lead glass sits a fist-sized, iridescent amber orb slowly weeping sizzling beads of golden formic acid into a basalt basin—**the Caustic Egg**.\n\n**Instructor Koride** stands rigidly beside her workbench, her jaw tight, while **High Chronicler Sefu** and **Lore-Keeper Tunde Osei** watch silently from the doorway—remembering the exact ethical question Sefu asked your cohort way back in Session 4: *"How do you confront a brilliant colleague keeping dangerous power behind locked doors?"*',
      startTurnId: 'turn-koride-1',
      returnNodeId: 's7-graduation-ceremony',
      nextNodeId: 's7-graduation-ceremony',
      turns: {
        'turn-koride-1': {
          id: 'turn-koride-1',
          speakerName: 'Instructor Koride',
          speakerRole: 'Entomologist & Faculty Scholar · Verdant Canopy',
          text: '"Before you lecture me, Conversants—I didn’t invite serpentfolk spies into Kafira!" Koride snaps defensively, though her knuckles are white on the desk edge. "This egg is a once-in-a-millennium specimen! If I handed it over to nervous council clerks, they’d lock it in a dark vault forever without ever understanding what sleeps inside!"',
          options: [
            {
              id: 'opt-koride-sense-motive',
              label: '[Sense Motive] Look past Koride’s sharp tone and clenched knuckles—is she driven by arrogance, or genuine dread over what sleeps inside the egg?',
              topicTag: 'Sense Motive',
              dc: 21,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's7_koride_motive_read',
              outcomes: {
                criticalSuccess:
                  'A startling realization: beneath her prickly pride, Koride hasn’t slept in days! The formic acid weeping from the orb grew stronger last week, and she was terrified that admitting she couldn’t decipher it alone would cost her the Verdant Canopy lab!',
                success:
                  'Beneath her defensive snap, you see sleepless exhaustion and real fear that the specimen is already outgrowing her private wards.',
                failure:
                  'Koride’s stern academic composure hides whatever doubts flicker behind her brass spectacles.',
              },
            },
            {
              id: 'opt-koride-inspect-egg',
              label: '[Arcana/Nature] Inspect the sizzling amber Caustic Egg through its triple lead-glass wards before deciding its fate.',
              topicTag: 'Inspect Relic',
              skill: 'arcana',
              dc: 22,
              stayOnTurn: true,
              setsFlag: 's7_egg_examined',
              outcomes: {
                criticalSuccess:
                  'Unmistakably ancient and alive: rhythmic luminescent pulses ripple inside the acid-weeping shell like a distant hive heartbeat—whatever sleeps within could burn straight through lead glass if left to a single scholar’s oversight!',
                success:
                  'Even through three thick wards, the orb radiates unmistakable primal-insect magic far older than Kafira’s canals.',
                failure:
                  'Golden beads of formic acid hiss softly down the orb’s impervious surface, resisting casual magical sight.',
              },
            },
            {
              id: 'opt-koride-empathy-accountability',
              label: '[Callback to Session 4 Q3!] Respect her brilliance—then lay Salathar’s iron journal beside the tank and insist the Council oversee the Caustic Egg openly so no student or citizen pays the price of secrecy again!',
              tone: 'Principled',
              skill: 'diplomacy',
              dc: 21,
              setsFlag: 's7_koride_resolved',
              nextTurnId: 'turn-koride-settlement',
              choice: {
                id: 's7_koride_verdict',
                value: 'open_council_oversight',
                summary: 'Persuaded Instructor Koride to accept open Council oversight and safe archival relocation for the Caustic Egg while keeping her research voice at the table.',
                traits: ['wise', 'principled'],
              },
              outcomes: {
                criticalSuccess:
                  'Koride’s fierce posture finally softens as she reads Salathar’s journal margin about the acid-dissolved potter’s levee. "...Citizens nearly drowned because I kept quiet," she murmurs quietly. "You’ve grown wiser than your teachers, Conversants. Take the containment key—I will join the Council’s relocation committee willingly."',
                success:
                  'After a tense silence, Koride exhales and slides the lead-glass containment key across the bench toward High Chronicler Sefu.',
                failure:
                  'Koride bristles angrily, yet facing Sefu, Tunde, and Salathar’s undeniable ledger she grudgingly yields custody of the egg to the Council.',
              },
            },
            {
              id: 'opt-koride-nature-ecology',
              label: '[Nature/Crafting] Speak as fellow naturalists—warn her that predatory hive-alchemy threatens Kafira’s entire watershed and propose a shared five-House containment ward!',
              tone: 'Collaborative',
              skill: 'nature',
              dc: 21,
              setsFlag: 's7_koride_resolved',
              nextTurnId: 'turn-koride-settlement',
              choice: {
                id: 's7_koride_verdict',
                value: 'ecological_stewardship',
                summary: 'Appealed to Verdant Canopy ecological stewardship to move the Caustic Egg under shared five-House protection.',
                traits: ['scholarly', 'compassionate'],
              },
              outcomes: {
                criticalSuccess:
                  'Speaking her own scientific language melts her stubbornness instantly: "You noticed the acid titration climbing too... fine. Five Houses working together can safely chart what one dome never could. Hand Sefu the basalt chest."',
                success:
                  'Recognizing the ecological hazard to Sunbough’s banyans and canals, Koride nods gravely and unlocks the lead-glass latches.',
                failure:
                  'Koride argues her triple-lead seals are spotless until Tunde points to the etched basalt floor—prompting her reluctant concession.',
              },
            },
            {
              id: 'opt-koride-society-transparency',
              label: '[Society] Invoke Sunbough’s Open-Archive Charter—dangerous relics require three named House custodians so no lone scholar becomes a spy’s target!',
              tone: 'Lawful',
              skill: 'society',
              dc: 21,
              setsFlag: 's7_koride_resolved',
              nextTurnId: 'turn-koride-settlement',
              choice: {
                id: 's7_koride_verdict',
                value: 'open_archive_charter',
                summary: 'Invoked Sunbough’s Open-Archive Charter to place the Caustic Egg under multi-House stewardship.',
                traits: ['lawful', 'principled'],
              },
              outcomes: {
                success:
                  'High Chronicler Sefu nods with grave pride as Koride lowers her eyes: "The Open-Archive Charter was written for precisely this hour. Very well—I will sign the custody transfer."',
                failure:
                  'Koride scoffs at "dusty bylaws" before yielding to Sefu’s quiet confirmation that the Charter stands binding.',
              },
            },
            {
              id: 'opt-koride-strict-censure',
              label: '[Stern Censure] Demand formal faculty censure and immediate confiscation of the Caustic Egg—Kafira’s safety comes before any scholar’s ego!',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 21,
              setsFlag: 's7_koride_resolved',
              nextTurnId: 'turn-koride-settlement',
              choice: {
                id: 's7_koride_verdict',
                value: 'formal_censure',
                summary: 'Demanded formal faculty censure and immediate Council confiscation of the Caustic Egg.',
                traits: ['stern', 'lawful'],
              },
              outcomes: {
                success:
                  'Pale and tight-lipped, Instructor Koride steps back from the basalt basin without another word as High Chronicler Sefu seals the containment orb under five-House ward.',
                failure:
                  'Koride argues sharply until Lore-Keeper Tunde steps forward quietly to uphold your demand and secure the relic.',
              },
            },
          ],
        },

        'turn-koride-settlement': {
          id: 'turn-koride-settlement',
          speakerName: 'High Chronicler Sefu & Lore-Keeper Tunde Osei',
          speakerRole: 'Council of Five Houses · Relic Custodianship',
          text: 'As the basalt containment chest seals shut with a dull metallic hiss, **High Chronicler Sefu** turns respectfully to your cohort: **"You uncovered this plot, saved Kafira’s canals, and stand one sunrise away from Lore-Speaker rank. How should the Council settle both Instructor Koride’s standing and the Caustic Egg’s relocation?"**',
          options: [
            {
              id: 'opt-koride-settle-co-research',
              label: '[Shared Expedition] Keep Koride on the five-House relocation committee under full peer review so her entomology genius helps neutralize the Egg safely.',
              tone: 'Collaborative',
              nextTurnId: 'turn-koride-2',
              choice: {
                id: 's7_egg_settlement',
                value: 'shared_committee_research',
                summary: 'Recommended Instructor Koride remain on the five-House relocation committee under transparent peer oversight.',
                traits: ['wise', 'collaborative'],
              },
              outcomes: {
                success:
                  'Koride lets out a quiet, steady breath and bows once to your cohort: "Fairer than I deserved. I will share every notebook openly from this hour forward."',
              },
            },
            {
              id: 'opt-koride-settle-reparations',
              label: '[Civic Restitution] Require Koride’s lab stipend to help fund Potter Amadi’s levee rebuilding and Botanist Sela’s Carnivorous Gardens restoration!',
              tone: 'Restorative',
              nextTurnId: 'turn-koride-2',
              choice: {
                id: 's7_egg_settlement',
                value: 'civic_reparations',
                summary: 'Directed Instructor Koride’s lab grant toward repairing the canal levee and Carnivorous Gardens harmed by the acid runoff.',
                traits: ['just', 'civic'],
              },
              outcomes: {
                success:
                  'Lore-Keeper Tunde nods decisively, and even Koride inclines her head: "Kafira paid for my secrecy—my research funds should heal what the acid touched."',
              },
            },
            {
              id: 'opt-koride-settle-wardens',
              label: '[Three-House Ward] Assign Lore-Keeper Tunde, Professor Hissara, and Flame-Vigil alchemists as joint custodians of the relocated basalt vault!',
              tone: 'Careful',
              nextTurnId: 'turn-koride-2',
              choice: {
                id: 's7_egg_settlement',
                value: 'three_house_custodians',
                summary: 'Placed the relocated Caustic Egg under three-House custodianship led by Tunde, Professor Hissara, and Flame-Vigil.',
                traits: ['prudent', 'lawful'],
              },
              outcomes: {
                success:
                  'Sefu marks the three-House escrow seal immediately: "Three keys, three Houses, zero blind spots—wise stewardship!"',
              },
            },
            {
              id: 'opt-koride-settle-probation',
              label: '[Strict Probation] Suspend Koride’s private laboratory privileges for one full year while the Egg is transferred far beyond Kafira’s canals.',
              tone: 'Firm',
              nextTurnId: 'turn-koride-2',
              choice: {
                id: 's7_egg_settlement',
                value: 'strict_probation',
                summary: 'Recommended a one-year suspension of Instructor Koride’s solo laboratory privileges during the Egg’s relocation.',
                traits: ['stern', 'principled'],
              },
              outcomes: {
                success:
                  'Koride sets her brass lab key silently onto the desk without protest as Tunde records the Council’s formal probation order.',
              },
            },
            {
              id: 'opt-koride-settle-vanguard',
              label: '[Book 3 Vanguard] Volunteer your newly graduating Lore-Speaker cohort as the Council’s official first-response vanguard if the Caustic Egg ever stirs again!',
              tone: 'Heroic',
              nextTurnId: 'turn-koride-2',
              choice: {
                id: 's7_egg_settlement',
                value: 'cohort_vanguard_vow',
                summary: 'Pledged your graduating Lore-Speaker cohort as the Council’s first-response vanguard for the relocated Caustic Egg.',
                traits: ['heroic', 'dedicated'],
              },
              outcomes: {
                success:
                  'High Chronicler Sefu smiles with deep pride: "Then your names will stand first on the escort charter—wherever the winds carry that relic in the seasons ahead!"',
              },
            },
          ],
        },

        'turn-koride-2': {
          id: 'turn-koride-2',
          speakerName: 'High Chronicler Sefu',
          speakerRole: 'Learned One & Grand Chronicler',
          text: 'High Chronicler Sefu lifts the sealed basalt containment chest and smiles with profound warmth at your cohort: **"Back at your Conversant interview, I asked what you would do when a brilliant peer hid danger in the name of knowledge. Today you answered not with clever words, but with courage. Now go wash the canal mud off your boots—all of Kafira is waiting at the Welcome Walk Obelisk to see you graduate as LORE-SPEAKERS!"**',
          options: [
            {
              id: 'opt-koride-ask-future',
              label: '[Investigate] Ask High Chronicler Sefu where the Council will relocate the Caustic Egg—and whether your cohort will be summoned if it stirs.',
              topicTag: 'Future Horizon',
              stayOnTurn: true,
              setsFlag: 's7_book3_hook_heard',
              outcomes: {
                success:
                  'Sefu’s gaze turns distant toward the southern horizon: "Far beyond Kafira’s outer ring, under sealed collegial escrow—and when you wear Lore-Speaker stoles next season, I suspect the winds beyond our city will call upon your courage once again."',
              },
            },
            {
              id: 'opt-koride-parting-word',
              label: '[Compassionate] Tell Instructor Koride quietly that Sunbough still needs her keen mind—so long as she never walks alone in secrecy again—then head to Graduation!',
              tone: 'Warm',
              concludesConversation: true,
              noticesSeedId: 'seed-b2-caustic-egg-relocated',
              outcomes: {
                success:
                  'Koride pauses at the doorway, her stern jaw softening by a fraction: "Congratulations, Lore-Speakers. Perhaps... I still have a lesson or two to learn from my students."',
              },
            },
            {
              id: 'opt-koride-to-graduation',
              label: 'Walk together out into the sunlit Welcome Walk for your Lore-Speaker Graduation Ceremony!',
              tone: 'Inspiring',
              concludesConversation: true,
              noticesSeedId: 'seed-b2-caustic-egg-relocated',
              outcomes: {
                success:
                  'Drums, chimes, and jubilant cheers swell across Sunbough Island as your cohort approaches the carved sandstone Obelisk!',
              },
            },
          ],
        },
      },
    },

    // ── BOOK 2 FINALE: LORE-SPEAKER GRADUATION CEREMONY (LEVEL 8!) ───────────

    's7-graduation-ceremony': {
      id: 's7-graduation-ceremony',
      type: 'conversation',
      title: 'Graduation at the Lore-Speaker Obelisk',
      location: 'The Sunbough Collegium · Welcome Walk Obelisk',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'full',
      introNarration:
        'Golden noon sunlight bathes the entire **Sunbough Collegium** as hundreds of students, faculty, and grateful citizens of Kafira crowd along Welcome Walk! In the front row sit **Magistrate-Mayor Asani**, **Bell-Captain Ayo**, **Master Potter Amadi**, **Scribe-Merchant Halima**, **Woodcarver Gona**, **Herder Ibi**, **Mada**, **Silken-Dawn Nyala** with her twin weavers, and all **nine Spire Dormitory classmates**—Zahir Slypaw hoisting a colossal tray of celebratory mango tarts while Kess, Amara, Dario, and the rest cheer until the banyan leaves shake!\n\nBefore the ancient sandstone **Lore-Speaker Obelisk**, **High Chronicler Sefu** and **Lore-Keeper Tunde Osei** hand each member of your cohort a gleaming silver-inlaid stylus to carve your names forever into eight millennia of scholarly history.',
      startTurnId: 'turn-grad-1',
      returnNodeId: 's7-debrief',
      nextNodeId: 's7-debrief',
      turns: {
        'turn-grad-1': {
          id: 'turn-grad-1',
          speakerName: 'High Chronicler Sefu & Lore-Keeper Tunde Osei',
          speakerRole: 'Faculty Mentors · Graduation Officiants',
          text: 'Lore-Keeper Tunde’s eyes glisten with unmistakable pride as he drapes the woven **Lore-Speaker Stole** over your shoulders: *"Four years ago you arrived on this island as wide-eyed initiates carrying chalk and curiosity. Today you saved Kafira’s heart without losing your own. Before you carve your names into the Obelisk, speak your graduation vow to the next generation of initiates!"*',
          options: [
            {
              id: 'opt-grad-vow-service',
              label: '"Magic belongs to the people beside us—we vow to walk the canals, listen before striking, and lift Kafira whenever the monsoon rises!"',
              tone: 'Inspiring',
              nextTurnId: 'turn-grad-mentorship',
              choice: {
                id: 's7_graduation_vow',
                value: 'civic_stewardship',
                summary: 'Dedicated your Lore-Speaker graduation vow to humble civic stewardship and listening before striking.',
                traits: ['compassionate', 'inspiring'],
              },
              outcomes: {
                success:
                  'Magistrate-Mayor Asani leads a thunderous ovation that ripples across all three turquoise canal rings!',
              },
            },
            {
              id: 'opt-grad-vow-truth',
              label: '"No secret hoard or false mask will ever stand unchallenged—we vow to seek truth openly and teach with courage!"',
              tone: 'Principled',
              nextTurnId: 'turn-grad-mentorship',
              choice: {
                id: 's7_graduation_vow',
                value: 'courageous_truth',
                summary: 'Dedicated your Lore-Speaker graduation vow to open truth and fearless mentorship.',
                traits: ['principled', 'bold'],
              },
              outcomes: {
                success:
                  'High Chronicler Sefu bows deeply in approval as every House banner dips in salute!',
              },
            },
            {
              id: 'opt-grad-vow-fellowship',
              label: '"None of us stood alone—we carve our names beside our Spire Dormitory friends, our teachers, and every neighbor who trusted us!"',
              tone: 'Warm',
              nextTurnId: 'turn-grad-mentorship',
              choice: {
                id: 's7_graduation_vow',
                value: 'enduring_fellowship',
                summary: 'Dedicated your Lore-Speaker graduation vow to the lifelong fellowship of Spire Dormitory and Kafira.',
                traits: ['warm', 'loyal'],
              },
              outcomes: {
                success:
                  'Zahir whoops aloud and all nine Spire Dormitory classmates surge forward for a chaotic, joyful group embrace!',
              },
            },
            {
              id: 'opt-grad-vow-folklore',
              label: '"Every voice on the monsoon wind matters—we vow to honor stories great and small, from canal potter to river fey!"',
              tone: 'Storyteller',
              nextTurnId: 'turn-grad-mentorship',
              choice: {
                id: 's7_graduation_vow',
                value: 'living_folklore',
                summary: 'Dedicated your Lore-Speaker graduation vow to living folklore, curiosity, and listening to every voice on the monsoon wind.',
                traits: ['eloquent', 'curious'],
              },
              outcomes: {
                success:
                  'Scribe-Merchant Halima raises her bronze story-lamp high while High Chronicler Sefu grins from ear to ear!',
              },
            },
            {
              id: 'opt-grad-vow-mercy',
              label: '"True strength is mercy, patience, and second chances—we vow to teach our initiates to heal before they ever draw steel!"',
              tone: 'Merciful',
              nextTurnId: 'turn-grad-mentorship',
              choice: {
                id: 's7_graduation_vow',
                value: 'courageous_mercy',
                summary: 'Dedicated your Lore-Speaker graduation vow to mercy, redemption, and healing Kafira’s fractures.',
                traits: ['merciful', 'wise'],
              },
              outcomes: {
                success:
                  'Bell-Captain Ayo rings a single golden honor-chime—and in the back of the crowd, Furnace-Pot Uba wipes soot from his grinning eyes!',
              },
            },
          ],
        },

        'turn-grad-mentorship': {
          id: 'turn-grad-mentorship',
          speakerName: 'High Chronicler Sefu ("The Learned One")',
          speakerRole: 'Grand Chronicler · Faculty Charter',
          text: 'As the applause settles, High Chronicler Sefu holds out a blank parchment charter stamped with all five House crests: **"Every newly elevated Level 8 Lore-Speaker cohort founds one new seminar or field fellowship for incoming first-year initiates! What legacy will bear your cohort’s names next term?"**',
          options: [
            {
              id: 'opt-grad-sem-folklore',
              label: '[Folklorist Circle] Found the "Monsoon Wind Storytelling Circle"—teaching initiates diplomacy, oral history, and river-fey courtesy alongside Tall Tails elders!',
              tone: 'Storyteller',
              nextTurnId: 'turn-grad-2',
              choice: {
                id: 's7_faculty_seminar',
                value: 'monsoon_folklore_circle',
                summary: 'Founded the Monsoon Wind Storytelling Circle to train incoming initiates in folklore, empathy, and fey diplomacy.',
                traits: ['eloquent', 'warm'],
              },
              outcomes: {
                success:
                  'Scribe-Merchant Halima and Sefu burst into delighted applause—your very first guest speakers are already lining up!',
              },
            },
            {
              id: 'opt-grad-sem-civic',
              label: '[Civic Stewardship] Establish the "Canal & Chime-Ringer Practicum"—pairing Sunbough initiates directly with Kafira artisans, potters, and watch wardens!',
              tone: 'Civic',
              nextTurnId: 'turn-grad-2',
              choice: {
                id: 's7_faculty_seminar',
                value: 'canal_civic_practicum',
                summary: 'Founded the Canal & Chime-Ringer Practicum bridging Sunbough scholarship with Kafira’s everyday neighborhoods.',
                traits: ['civic', 'practical'],
              },
              outcomes: {
                success:
                  'Bell-Captain Ayo and Master Potter Amadi cheer aloud as Magistrate-Mayor Asani signs the city’s co-sponsorship on the spot!',
              },
            },
            {
              id: 'opt-grad-sem-ecology',
              label: '[Wilds Conservation] Launch the "Living Canopy Sanctuary Track"—training initiates in nonlethal beast care and peaceful relocation with Professor Hissara and Mada!',
              tone: 'Compassionate',
              nextTurnId: 'turn-grad-2',
              choice: {
                id: 's7_faculty_seminar',
                value: 'living_canopy_sanctuary',
                summary: 'Founded the Living Canopy Sanctuary Track dedicated to nonlethal conservation and peaceful wilds stewardship.',
                traits: ['compassionate', 'nature'],
              },
              outcomes: {
                success:
                  'Professor Hissara bows deeply in bronze-scaled pride while Mada and Herder Ibi whistle in raucous approval!',
              },
            },
            {
              id: 'opt-grad-sem-wards',
              label: '[Counter-Espionage] Charter the "Unmasked Truth Ward-Studio"—teaching initiates to pierce illusions, spot infiltrators, and safeguard Kafira from hidden cabals!',
              tone: 'Vigilant',
              nextTurnId: 'turn-grad-2',
              choice: {
                id: 's7_faculty_seminar',
                value: 'unmasked_truth_studio',
                summary: 'Founded the Unmasked Truth Ward-Studio training initiates in counter-illusion and civic defense.',
                traits: ['vigilant', 'scholarly'],
              },
              outcomes: {
                success:
                  'Lore-Keeper Tunde nods with quiet gratitude—"After Salathar’s mirrors, Sunbough will never sleep blind again."',
              },
            },
            {
              id: 'opt-grad-sem-artisans',
              label: '[Open Craft Fellowship] Create the "Open Kiln & Chisel Fellowship"—welcoming self-taught Kafira geniuses like Furnace-Pot Uba and Woodcarver Gona onto faculty!',
              tone: 'Visionary',
              nextTurnId: 'turn-grad-2',
              choice: {
                id: 's7_faculty_seminar',
                value: 'open_kiln_fellowship',
                summary: 'Founded the Open Kiln & Chisel Fellowship opening Sunbough’s workshops to brilliant self-taught Kafira artisans.',
                traits: ['visionary', 'just'],
              },
              outcomes: {
                success:
                  'Woodcarver Gona claps both sawdust-dusted hands together while Furnace-Pot Uba lets out a thunderous cheer from the canal steps!',
              },
            },
          ],
        },

        'turn-grad-2': {
          id: 'turn-grad-2',
          speakerName: 'The Sunbough Collegium & Kafira',
          speakerRole: 'Book 2 Climax · Level 8 Lore-Speakers',
          text: 'Silver dust glitters off the ancient sandstone as your names join eight thousand years of Sunbough Lore-Speakers! Above the ring-canals, bronze chimes ring in jubilant harmony—Book 2 (*Voices on the Monsoon Wind*) is complete, and your new life as Level 8 faculty mentors begins!',
          options: [
            {
              id: 'opt-grad-toast-peers',
              label: '[Spire Dormitory] Share a celebratory mango tart with Zahir, Kess, Amara, Dario, and all nine classmates before closing the ceremony!',
              topicTag: 'Spire Friends',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Zahir presses two extra warm mango tarts into your hands while Kess and Amara promise to pack their field satchels the instant you lead your first Book 3 expedition!',
              },
            },
            {
              id: 'opt-grad-greet-kafira',
              label: '[Kafira Allies] Step down to embrace Magistrate-Mayor Asani, Bell-Captain Ayo, Mada, Woodcarver Gona, and Herder Ibi!',
              topicTag: 'Civic Neighbors',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Magistrate-Mayor Asani pins a miniature golden canal-bridge emblem onto each Lore-Speaker stole: "Wherever Sunbough sends you next, Kafira’s doors—and our gratitude—are yours forever!"',
              },
            },
            {
              id: 'opt-grad-carve-legacy',
              label: 'Carve a quiet dedication beneath your names to Sunbough’s future initiates, and conclude Book 2!',
              tone: 'Reflective',
              concludesConversation: true,
              setsFlag: 's7_graduation_complete',
              noticesSeedId: 'seed-b2-lore-speaker-obelisk',
              outcomes: {
                success:
                  'Your dedication catches the noon sun in silver filigree—welcome to Level 8, Lore-Speakers, and the threshold of Book 3 (Hurricane’s Howl)!',
              },
            },
            {
              id: 'opt-grad-finish',
              label: 'Raise your spirit masks to the sunlit canopy and record your Book 2 Chronicle!',
              tone: 'Triumphant',
              concludesConversation: true,
              setsFlag: 's7_graduation_complete',
              noticesSeedId: 'seed-b2-lore-speaker-obelisk',
              outcomes: {
                success:
                  'Congratulations, Lore-Speakers!! Welcome to Level 8 and the threshold of Book 3 (Hurricane’s Howl)!',
              },
            },
          ],
        },
      },
    },

    // ── SESSION 7 DEBRIEF: BOOK 2 FINALE & LEVEL 8 GRADUATION ────────────────

    's7-debrief': {
      id: 's7-debrief',
      type: 'debrief',
      title: 'Book 2 Complete — Graduated as Level 8 Lore-Speakers!',
      location: 'The Sunbough Collegium · Welcome Walk Obelisk',
      xpAward: 1000,
      // 600 gp for the party of four.
      goldAwardPerPc: 150,
      reputationAward: 5,
      factionAffected: 'Grand Archive',
      setsFlag: 's7_book2_complete',
      baseSummary:
        'You have completed **Book 2: *Voices on the Monsoon Wind***! From High Chronicler Sefu’s oral review and ten vibrant civic commissions across Kafira to the eleven flooded rooms of Magistrate-Mayor Asani’s estate, Salathar the Mirror-Tongue’s shattered identity, and the Ordeal of the Caustic Egg, your cohort has risen from Attendants to Conversants—and now full **Level 8 Lore-Speakers** of the Sunbough Collegium.\n\nYour names stand carved forever on the Obelisk, ready to lead a new generation of initiates beyond Kafira when **Book 3: *Howl of the Endless Tempest*** begins!',
      chronicleSummary:
        'Completed Book 2 Finale (The Flooded Manor & Graduation): infiltrated all 11 rooms of Asani’s Flooded Manor, rescued the real Magistrate-Mayor, defeated Salathar the Mirror-Tongue, resolved Instructor Koride’s Caustic Egg ordeal, and graduated as Level 8 Lore-Speakers.',
      nextArcTeaser:
        'Next in Chapter 8 (The Missing Student & Ruins of Red-Silt): you take on your first class as Lore-Speaker faculty, and one of them vanishes toward Kituva before the western expedition departs.',
    },
  },
};
