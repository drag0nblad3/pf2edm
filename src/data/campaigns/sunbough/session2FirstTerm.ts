import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK1_ENCOUNTER_MAP } from './encounters';
import { SUNBOUGH_MAPS } from './maps';

/**
 * Book 1, Chapter 2: First Term & The Starday Bouts (Levels 2–3).
 * Story-rich first term featuring a multi-turn faculty council briefing reacting
 * to Chapter 1 flags, pre-bout banter with Coach Mafika & classmates, Ndali
 * Whisperbone's library visions, Instructor Koride's living-ink ritual, and
 * multi-choice Spirit-Mask Carving Night vignettes with canonical peers.
 */
export const SUNBOUGH_SESSION_2_FIRST_TERM: SessionModule = {
  id: 'sunbough-s2-first-term',
  schemaVersion: 2,
  sessionNumber: 2,
  title: 'First Term & The Starday Bouts',
  subtitle: 'Book 1, Chapter 2 · Pests, Sparring Rings, and the First Masking',
  golarionRegion: 'The Sunbough Collegium · Tree-Stump Library & Tireless Auditorium',
  levelRange: { min: 2, max: 3 },
  advancementXp: 1000,
  downtimeDays: 14,
  ventureCaptain: 'Instructor Koride & Coach Mafika',
  summary:
    'Meet with Lore-Keeper Tunde Osei and Instructor Koride as escalating insect and gremlin disruptions rattle first term, clear the Dining Hall Kitchen, investigate the Tree-Stump Library alongside Ndali Whisperbone, step into Coach Mafika’s Starday construct exhibition, carve your personal spirit masks with your Spire Dormitory classmates, and defend Tireless Auditorium during the First Masking Ceremony.',
  continuityNotes:
    'Completing Chapter 2 confirms that insects and gremlins are being driven upward from forgotten caverns beneath the Tree-Stump Library, cements bonds across all nine Spire Dormitory peers, and unlocks First Masking standing entering Chapter 3.',
  foreshadowingSeeds: [
    {
      id: 'seed-library-cellar-hatch',
      title: 'Root-Bound Cellar Hatch Under the Library',
      hintText:
        'A torn charcoal survey sketch found on the Tree-Stump Library raiders marks a sealed cellar stairway leading into red-clay tunnels beneath the campus.',
      originSession: 2,
      status: 'seeded',
      triggerFlag: 's2_library_secured',
    },
    {
      id: 'seed-stone-phasing-sign',
      title: 'Chisel-Smooth Tunnel Scars',
      hintText:
        'The giant beetles that erupted inside Tireless Auditorium carry powdered limestone on their mandibles—as if someone reshaped solid stone to herd them upward.',
      originSession: 2,
      status: 'seeded',
      triggerFlag: 's2_masking_defended',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s2-ndali-vision',
      question:
        'Ndali Whisperbone sensed cold grief echoing beneath the Tree-Stump Library roots long before the beetles broke into Tireless Auditorium. Do you think whoever is down there wants to destroy the Collegium—or prove something to it?',
      requiresFlag: 's2_ndali_vision_heard',
      priority: 14,
      dmNote: 'Foreshadows the tragic backstory of Maren Stonevein (the Basalt Shade) in Chapter 3.',
    },
    {
      id: 'refl-s2-crowd-starday',
      question:
        'Stepping out of the Starday sparring rings with the bleachers chanting your cohort’s name, what surprised you most about how your team fought side by side under pressure?',
      requiresFlag: 's2_crowd_rallied',
      priority: 11,
      dmNote: 'Rewards winning over the crowd during Coach Mafika’s pre-bout conversation.',
    },
    {
      id: 'refl-s2-starday',
      question:
        'Coach Mafika’s construct bout proved your cohort can hold its own in front of all five Houses. Which classmate’s reaction from the stands meant the most to you?',
      requiresFlag: 's2_starday_won',
      priority: 8,
      dmNote: 'Builds camaraderie before the Chapter 3 subterranean delve.',
    },
    {
      id: 'refl-s2-mask-symbol',
      question:
        'When you raised your freshly carved spirit mask inside Tireless Auditorium—even as danger crashed through the doors—what quiet promise did you make to the Collegium?',
      priority: 5,
      dmNote: 'Connects directly to the Mask Workshop motif chosen in SunboughCampusHub.',
    },
  ],
  startNodeId: 's2-term-opening',
  authoredBy: 'builtin',
  createdAt: '2026-12-22T00:00:00.000Z',
  nodes: {
    's2-term-opening': {
      id: 's2-term-opening',
      type: 'conversation',
      title: 'Mid-Term Tea & Unsettling Specimens',
      location: 'Cascade Weavers Study Pavilion',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      npcId: 'mentor-tunde-osei',
      restAvailability: 'full',
      restReason: 'Fresh morning at the start of First Term; full daily preparations complete.',
      introNarration:
        'Four lively weeks of first-term lectures, late-night Spire Dormitory study circles, and riverside picnics have flown by in a blur of marigold banners and ink-stained fingers. This morning, Lore-Keeper Tunde Osei summons your cohort to a breezy terrace pavilion overlooking the canal, where Senior Cascade Weaver Instructor Koride hovers excitedly over three glass jars containing oversized iridescent carapaces.\n\n"Marvelous chitin density—truly extraordinary!" Koride murmurs, adjusting her beetle-wing brooch before glancing up with bright, sharp eyes. "Oh! You’re Tunde’s promising new initiates! Come look—our campus pests have developed an *awfully* coordinated sense of timing."',
      startTurnId: 'turn-s2-council',
      returnNodeId: 's2-term-hub',
      nextNodeId: 's2-term-hub',
      turns: {
        'turn-s2-council': {
          id: 'turn-s2-council',
          speakerName: 'Instructor Koride & Lore-Keeper Tunde Osei',
          speakerRole: 'Senior Cascade Weaver & Primary Faculty Mentor',
          text: 'Tunde sets the brass snare-chime from the Introduction Ceremony beside Koride’s specimen jars. "First the bathhouse drain, then the Introduction Ceremony, and now fresh reports from the Dining Hall Kitchen and the Tree-Stump Library. Before we divide duties for the weeks leading up to the First Masking Ceremony, tell us what you’ve pieced together so far."',
          isTopicHub: true,
          hubPrompt: 'Share clues from Orientation Week, examine Koride’s specimens, or set your cohort’s investigative plan.',
          options: [
            {
              id: 'opt-s2-share-skrik',
              label: '[Ch. 1 Clue] Report Skrik-Tooth’s confession about a "quiet stone-walker" herding giant bugs below the library.',
              tone: 'Urgent',
              requiresFlag: 's1_skrik_confession',
              stayOnTurn: true,
              setsFlag: 's2_faculty_told_stonewalker',
              outcomes: {
                success:
                  'Tunde goes completely still, his fingers tightening around his cedar staff, while Koride’s pencil snaps in half. "A stone-shaper—under the Tree-Stump Library?!" Koride whispers. Tunde exhales slowly: "Thank you for earning that gremlin’s honesty instead of silencing them. That single warning may have just saved lives before the Masking Ceremony."',
              },
            },
            {
              id: 'opt-s2-recall-peaceful-barn',
              label: '[Ch. 1 Callback] Mention that even the Storage Barn pugwampis looked frightened of the floor drains.',
              tone: 'Observant',
              requiresFlag: 's1_barn_peaceful',
              hiddenIfAnyFlag: ['s2_faculty_told_stonewalker'],
              stayOnTurn: true,
              setsFlag: 's2_faculty_warned_drains',
              outcomes: {
                success:
                  'Tunde nods solemnly. "Your bloodless resolution at the Storage Barn already impressed the Sunstorm Wardens—and your eye for detail proves why. Gremlins rarely huddle indoors unless something far fiercer owns the dark beneath them."',
              },
            },
            {
              id: 'opt-s2-inspect-specimens',
              label: 'Inspect Koride’s three glass specimen jars for clues about where these insects nested.',
              topicTag: 'Examine Specimens',
              skill: 'nature',
              dc: 15,
              stayOnTurn: true,
              setsFlag: 's2_koride_beetle_note',
              outcomes: {
                criticalSuccess:
                  'You point out pale limestone grit wedged beneath the beetles’ leg joints and faint fungal spores along their antennae. Koride claps her hands in delight: "Brilliant eye! That’s cave-limestone dust mixed with deep banyan root-mold—these specimens didn’t wander in from the riverbanks; they were driven straight up from sealed caverns!"',
                success:
                  'Fine red clay and powdered limestone coat the carapaces—these insects lived deep underground before bursting onto campus.',
                failure:
                  'They look like unusually large, well-fed subterranean centipedes and beetles, though their exact origin escapes you.',
              },
            },
            {
              id: 'opt-s2-ask-koride-fascination',
              label: '[Sense Motive] Gauge why Instructor Koride seems half-worried and half-thrilled by the insect surge.',
              topicTag: 'Sense Motive',
              dc: 15,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's2_koride_passion_known',
              outcomes: {
                criticalSuccess:
                  'Koride bears zero malice—she is simply an irrepressible academic naturalist who gets genuinely dazzled by rare insects even while worried for her students’ safety. Appeal to her scientific curiosity and she’ll share everything she knows.',
                success:
                  'Koride’s excitement is pure scholarly passion for strange creatures; beneath it, she deeply values student safety and crisp research.',
                failure:
                  'It’s hard to read her beneath the rapid-fire entomology jargon and clinking glass vials.',
                criticalFailure:
                  'You briefly suspect Koride might be secretly raising giant centipedes in the basement for extra credit.',
              },
            },
            {
              id: 'opt-s2-move-plan',
              label: 'Ask how our cohort should balance these mysteries with First Term exams and the Starday Bouts.',
              nextTurnId: 'turn-s2-stance',
              outcomes: {
                success:
                  'Tunde smiles warmly, lifting a fresh parchment schedule stamped with emerald wax.',
              },
            },
          ],
        },

        'turn-s2-stance': {
          id: 'turn-s2-stance',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Primary Faculty Mentor & Archivist',
          text: '"Life at Sunbough never pauses for a mystery—nor should it! Coach Mafika is already chalking the rings for the Starday construct exhibition, Instructor Koride needs capable secondary casters for her living-ink ward ritual, and every first-year will soon carve their personal spirit mask for Tireless Auditorium. How does your cohort intend to investigate these disturbances while keeping campus spirits high?"',
          options: [
            {
              id: 'opt-s2-plan-quiet',
              label: '"Quiet scholarly inquiry—gather hard proof in the Library and Kitchen before alarming the student body."',
              tone: 'Measured',
              setsFlag: 's2_approach_quiet',
              nextTurnId: 'turn-s2-sendoff',
              choice: {
                id: 's2_investigation_approach',
                value: 'quiet',
                summary: 'Chose discreet scholarly investigation to keep campus calm ahead of the First Masking.',
                traits: ['measured', 'analytical'],
                note: '{pc} favored quiet evidence-gathering so first-term classes wouldn’t panic.',
              },
              outcomes: {
                success:
                  'Tunde nods appreciatively. "Prudent and composed. Bring every scrap of evidence straight back to the faculty desk—and don’t forget to rest between sweeps."',
              },
            },
            {
              id: 'opt-s2-plan-peers',
              label: '"Enlist our Spire Dormitory peers as eyes and ears—nine brilliant classmates see more than one cohort alone."',
              tone: 'Collaborative',
              setsFlag: 's2_approach_peers',
              nextTurnId: 'turn-s2-sendoff',
              choice: {
                id: 's2_investigation_approach',
                value: 'peers',
                summary: 'Enlisted Spire Dormitory classmates as an informal campus watch network.',
                traits: ['collaborative', 'trusting'],
                note: '{pc} brought Spire Dormitory friends into the effort to watch over Sunbough.',
                dmHook: 'Peers like Ndali, Torin, and Kweku actively trade rumors during Mask Carving Night.',
              },
              outcomes: {
                success:
                  'Koride grins brightly. "Community is the Collegium’s oldest ward! Just make sure Torin doesn’t turn roof-watching into another scale-mail footrace."',
              },
            },
            {
              id: 'opt-s2-plan-bold',
              label: '"Step out front boldly—clear every outbreak visibly and shine in the Starday rings so saboteurs know we’re watching."',
              tone: 'Bold',
              setsFlag: 's2_approach_bold',
              nextTurnId: 'turn-s2-sendoff',
              choice: {
                id: 's2_investigation_approach',
                value: 'bold',
                summary: 'Pledged to confront campus disruptions openly and rally morale through the Starday Bouts.',
                traits: ['bold', 'inspiring'],
                note: '{pc} chose visible courage to steady campus morale.',
              },
              outcomes: {
                success:
                  'Tunde chuckles with pride. "True Sunstorm Warden heart! Show the island what confident initiates look like—and still keep your wits sharp in the dark."',
              },
            },
          ],
        },

        'turn-s2-sendoff': {
          id: 'turn-s2-sendoff',
          speakerName: 'Instructor Koride',
          speakerRole: 'Senior Scholar · Cascade Weavers',
          text: '"Head Cook Binta just sent a frantic runner from the Dining Hall Kitchen, Ndali Whisperbone spotted shredded scrolls inside the Tree-Stump Library after dusk, and Coach Mafika’s banners are already flying over the Sparring Field. Handle at least three term duties before dressing in your best robes for the First Masking Ceremony in Tireless Auditorium!"',
          options: [
            {
              id: 'opt-s2-start-term',
              label: 'Thank Lore-Keeper Tunde and Instructor Koride, and head out across the campus.',
              concludesConversation: true,
              setsFlag: 's2_briefing_complete',
              outcomes: {
                success:
                  'Banners of emerald and marigold ripple overhead as bells ring the start of First Term’s busiest week.',
              },
            },
          ],
        },
      },
    },

    's2-term-hub': {
      id: 's2-term-hub',
      type: 'hub',
      title: 'First Term · Escalating Campus Mysteries',
      location: 'The Sunbough Collegium Campus',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'full',
      restReason: 'Spire Dormitory quarters permit full overnight recovery between term duties.',
      narration:
        'Emerald and marigold bunting flutters across the bridges of Sunbough Island ahead of the First Masking Ceremony. Tackle at least three First Term assignments—from clearing the Dining Hall Kitchen and investigating the Tree-Stump Library with Ndali Whisperbone to entering Coach Mafika’s Starday exhibition, assisting Koride’s living-ink ritual, and carving your spirit masks with Spire Dormitory classmates—before gathering inside Tireless Auditorium.',
      maxTimeSegments: 5,
      minTimeSegmentsRequired: 3,
      segmentMinutes: 180,
      climaxNodeId: 's2-masking-combat',
      climaxLabel: 'Attend the First Masking Ceremony in Tireless Auditorium',
      leads: [
        {
          id: 'lead-s2-kitchen',
          title: 'Dining Hall Kitchen Outbreak',
          location: 'Collegium Dining Hall Kitchen',
          category: 'Optional Combat',
          description:
            'Answer Head Cook Binta’s urgent summons as a carpet of centipedes swarms out from beneath the brick baking ovens and produce crates.',
          targetNodeId: 's2-kitchen-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-library',
          title: 'After-Hours Disturbance in the Tree-Stump Library',
          location: 'Tree-Stump Library (West Campus)',
          category: 'Investigation',
          description:
            'Meet Ndali Whisperbone inside the colossal hollowed tree-trunk archive, inspect torn blueprints, and catch the gremlins raiding the lower stacks.',
          targetNodeId: 's2-library-explore',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-starday',
          title: 'Starday Construct Sparring Exhibition',
          location: 'Sparring Field (East Campus)',
          category: 'Conversation',
          description:
            'Trade banter with Coach Mafika, Amara Kofi, and Torin Skyflame before stepping into the sparring rings for three bouts against constructs of woven branches piloted by leshys, two heroes at a time.',
          targetNodeId: 's2-starday-prebout',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-ritual',
          title: 'Living-Ink Ward Ritual Assist',
          location: 'Cascade Weavers Study Terrace',
          category: 'Investigation',
          description:
            'Serve as secondary casters beside Instructor Koride and Sadia Omen during an intricate botanical ink ritual to stabilize an elder envoy’s protective ward.',
          targetNodeId: 's2-tattoo-ritual',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-mask-night',
          title: 'Spirit-Mask Carving Night with Dormitory Peers',
          location: 'Spire Dormitory Lounge',
          category: 'Conversation',
          description:
            'Gather chisels, river pigments, and spiced hibiscus tea to carve your personal spirit masks alongside Torin, Sadia, Ndali, Kweku, and Kess.',
          targetNodeId: 's2-peer-evening',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.campusOverview.url,
        aspectRatio: '3 / 4',
        startXPct: 50,
        startYPct: 50,
        ambientHint:
          'Banners of emerald and burnished marigold hang across every bridge in honor of the upcoming First Masking Ceremony.',
        markers: [
          {
            id: 'mk-s2-kitchen',
            label: 'Dining Hall Kitchen',
            subtitle: 'Centipede Outbreak',
            kind: 'hub_lead',
            xPct: 62,
            yPct: 76,
            hubLeadId: 'lead-s2-kitchen',
            targetNodeId: 's2-kitchen-combat',
          },
          {
            id: 'mk-s2-library',
            label: 'Tree-Stump Library',
            subtitle: 'Ndali’s Warning & Archive Ambush',
            kind: 'hub_lead',
            xPct: 16,
            yPct: 44,
            hubLeadId: 'lead-s2-library',
            targetNodeId: 's2-library-explore',
          },
          {
            id: 'mk-s2-starday',
            label: 'Sparring Field',
            subtitle: 'Coach Mafika & Starday Bouts',
            kind: 'hub_lead',
            xPct: 82,
            yPct: 52,
            hubLeadId: 'lead-s2-starday',
            targetNodeId: 's2-starday-prebout',
          },
          {
            id: 'mk-s2-ritual',
            label: 'Study Terrace',
            subtitle: 'Koride’s Living-Ink Ritual',
            kind: 'hub_lead',
            xPct: 48,
            yPct: 36,
            hubLeadId: 'lead-s2-ritual',
            targetNodeId: 's2-tattoo-ritual',
          },
          {
            id: 'mk-s2-peers',
            label: 'Spire Dormitory',
            subtitle: 'Spirit-Mask Carving Night',
            kind: 'hub_lead',
            xPct: 76,
            yPct: 68,
            hubLeadId: 'lead-s2-mask-night',
            targetNodeId: 's2-peer-evening',
          },
          {
            id: 'mk-s2-auditorium',
            label: 'Tireless Auditorium',
            subtitle: 'Chapter 2 Climax · First Masking Ceremony',
            kind: 'climax',
            xPct: 35,
            yPct: 33,
            targetNodeId: 's2-masking-combat',
          },
        ],
      },
    },

    's2-kitchen-combat': {
      id: 's2-kitchen-combat',
      type: 'combat',
      title: 'Dining Hall Kitchen Infestation',
      location: 'Collegium Dining Hall Kitchen',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.kitchenPests),
      victoryFlag: 's2_kitchen_saved',
      victoryNarration:
        'You sweep the last of the centipedes clear of the simmering plantain stew as Head Cook Binta cheers with a raised copper ladle and presses warm spice-buns into your hands! Kneeling beside the brick baking oven, however, your smiles fade: fresh mortar cracks split the flagstones behind the hearth, leaking damp red clay from deep beneath the kitchen foundation.',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-term-hub',
    },

    's2-library-explore': {
      id: 's2-library-explore',
      type: 'exploration',
      title: 'Clues Inside the Tree-Stump Library',
      location: 'Tree-Stump Library · Central Stacks',
      backdropUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
      restAvailability: 'short_only',
      narration:
        'Late afternoon sunbeams slant down the towering hollowed heartwood of the Tree-Stump Library, illuminating swirling motes of cedar dust and shredded architectural vellum scattered across the central reading rugs. Beside the southern archway, Chroniclers’ Hearth initiate Ndali Whisperbone crouches with one hand resting on her fuzzy two-foot river-croc, Miri, listening intently toward the cobwebbed northwest root alcove where faint chittering echoes.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect the shredded blueprints, trace the muddy tracks, or speak with Ndali Whisperbone before confronting the raiders.',
      hotspots: [
        {
          id: 'hs-lib-scrolls',
          label: 'Reconstruct the Shredded Campus Blueprints',
          description:
            'Piece together torn architectural vellum scattered beside the northeast reading desks.',
          skill: 'society',
          dc: 15,
          timeMinutes: 15,
          checkAction: 'decipher-writing',
          setFlagOnSuccess: 's2_library_blueprints_read',
          outcomes: {
            criticalSuccess:
              'These are original foundation surveys from two centuries ago! Someone specifically tore out the chart of the subterranean cellar stairs beneath the library floor—and wrote a cramped marginal note in old student shorthand: "Drainage vault connects straight beneath Tireless Auditorium."',
            success:
              'The shredded pages depict old storage cellars and spring-fed drainage tunnels running directly beneath the Tree-Stump Library.',
            failure:
              'Too many scraps have been chewed into confetti to reconstruct the full layout, though the ink clearly shows underground chambers.',
          },
        },
        {
          id: 'hs-lib-roots',
          label: 'Trace the Muddy Footprints Near the Cobwebbed Root Alcove',
          description:
            'Check the small clawed footprints leading away from the northwest wooden roots.',
          skill: 'survival',
          dc: 15,
          timeMinutes: 10,
          checkAction: 'track',
          setFlagOnSuccess: 's2_library_tracks_found',
          outcomes: {
            criticalSuccess:
              'Four sets of inky gremlin tracks climb straight out of a pried-up cedar floorboard disguised behind hanging cobwebs! You catch sight of their darting silhouettes crouching behind the northern book stacks.',
            success:
              'Small gremlin prints dusted in subterranean red clay lead around the north side of the central book stacks.',
            failure:
              'A muffled snicker and the crisp rip of vellum give away intruders lurking behind the northern shelves.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
        aspectRatio: '24 / 16',
        startXPct: 50,
        startYPct: 82,
        ambientHint: 'The scent of cedarwood, old paper, and damp subterranean clay fills the hollowed stump.',
        markers: [
          {
            id: 'mk-lib-ndali',
            label: 'Ndali Whisperbone & Miri',
            subtitle: 'Talk to the Bone-Whisper Augur',
            kind: 'conversation',
            xPct: 50,
            yPct: 70,
            npcId: 'ndali-whisperbone',
            npcName: 'Ndali Whisperbone',
            npcRole: 'Bone-Whisper Augur · Chroniclers’ Hearth',
            inlineDialogue: {
              greeting:
                'Ndali hums a soft, steady note beneath her breath as Miri—her fuzzy river-croc companion—tilts its snout toward the northwest roots. "I’m so glad you came quickly! I stayed late transcribing Chroniclers’ Hearth registries when those little gremlins popped straight out of the floorboards. Wait—before you rush them, can you feel that? The air near those roots feels... mournful."',
              options: [
                {
                  id: 'inl-ndali-vision',
                  label: 'Ask Ndali to describe what her augur senses pick up beneath the library floor.',
                  skill: 'religion',
                  dc: 15,
                  stayOnTurn: true,
                  setsFlag: 's2_ndali_vision_heard',
                  noticesSeedId: 'seed-library-cellar-hatch',
                  outcomes: {
                    criticalSuccess:
                      'Matching her calm breathing unlocks a vivid resonance. Ndali shivers softly: "It isn’t mindless malice down there... it’s *grief* turned sharp as basalt. Someone who once loved these halls—someone whose spirit mask was never finished—has been carving through the limestone below us for years."',
                    success:
                      'Ndali closes her eyes briefly. "There’s an old cellar stair under those northwest cobwebs—and a lonely, bitter presence guiding these gremlins from deep below."',
                    failure:
                      'Ndali frowns apologetically. "The gremlins’ noisy giggling scrambles the impression—I just know they climbed up from under the roots."',
                  },
                },
                {
                  id: 'inl-ndali-protect',
                  label: 'Ask Ndali to gather the unharmed rare folios near the doorway while your cohort clears the stacks.',
                  stayOnTurn: true,
                  setsFlag: 's2_ndali_folios_saved',
                  outcomes: {
                    success:
                      'Ndali smiles gratefully, scooping up three leather-bound chronicles while Miri trots at her heels. "Be careful around the north shelves—the ink on those scrits’ fingers will make you sick if it gets on you!"',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-lib-desks',
            label: 'Shredded Blueprints',
            kind: 'skill_check',
            xPct: 72,
            yPct: 35,
            hotspotId: 'hs-lib-scrolls',
          },
          {
            id: 'mk-lib-alcove',
            label: 'Cobwebbed Root Alcove',
            kind: 'skill_check',
            xPct: 30,
            yPct: 28,
            hotspotId: 'hs-lib-roots',
          },
          {
            id: 'mk-lib-combat',
            label: 'Confront the Book-Raiders',
            kind: 'exit',
            xPct: 50,
            yPct: 32,
            targetNodeId: 's2-library-combat',
          },
        ],
      },
      returnNodeId: 's2-term-hub',
      nextNodeId: 's2-library-combat',
      nextLabel: 'Corner the Gremlin Raiders Behind the Stacks',
    },

    's2-library-combat': {
      id: 's2-library-combat',
      type: 'combat',
      title: 'Tree-Stump Library Book-Raiders',
      location: 'Tree-Stump Library · Central Stacks',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.libraryRaiders),
      victoryFlag: 's2_library_secured',
      noticesSeedOnVictoryId: 'seed-library-cellar-hatch',
      victoryNarration:
        'The book-raiding gremlins scatter or surrender, dropping a charcoal survey sketch of a sealed basement stairway hidden directly beneath the library’s northwest roots. Ndali Whisperbone rushes over with Miri to help rescue the scattered manuscripts, and when you deliver the sketch to Lore-Keeper Tunde Osei, his expression turns grave: "Wait until after the First Masking Ceremony—then we assemble a proper delving expedition."',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-library-silverfish',
    },

    's2-library-silverfish': {
      id: 's2-library-silverfish',
      type: 'combat',
      title: 'The Scroll Room Swarm',
      location: 'Tree-Stump Library · Northeast Reading Room',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.librarySilverfish),
      victoryFlag: 's2_library_scrolls_saved',
      victoryNarration:
        'The last silverfish drop from the racks like spilled coins. Ndali gathers up the pages they had not reached and counts them twice.',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-library-study',
    },

    's2-library-study': {
      id: 's2-library-study',
      type: 'combat',
      title: 'Hunger in the Sleeping Nook',
      location: 'Tree-Stump Library · Southeast Sleeping Nook',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.libraryStudy),
      victoryFlag: 's2_library_nook_cleared',
      victoryNarration:
        'With the nook quiet, Ndali leads you to the last closed door. Three more skeins of old spell-light circle the ceiling inside. She opens a window, hums to them, and they pour out into the evening without a fight. On the shelf below lies the staff they were guarding: a carved animal staff, which the librarians insist you keep.',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-term-hub',
    },

    's2-starday-prebout': {
      id: 's2-starday-prebout',
      type: 'conversation',
      title: 'The Chalked Rings of the Starday Exhibition',
      location: 'Sunbough Sparring Field · Bleacher Edge',
      backdropUrl: SUNBOUGH_MAPS.stardayTournament.url,
      restAvailability: 'full',
      restReason: 'Coach Mafika’s stewards provide cool water, chalk, and quick prep before the brass gong sounds.',
      introNarration:
        'Sunlight floods the emerald grass of the Sparring Field as students from all five Houses pack the wooden benches and drum rhythms on their knees. Beside a rack of practice staves stands Coach Mafika—broad-shouldered, grinning beneath a Sunstorm Warden sash—while a shieldbearer construct of woven branches waits in the center ring, a giggling leaf leshy grinning out through its ribs.\n\nFrom the front bench, Amara Kofi waves both arms overhead while Torin Skyflame—naturally wearing full scale mail in the afternoon heat—whoops loud enough to startle the palms.',
      startTurnId: 'turn-mafika-rules',
      returnNodeId: 's2-term-hub',
      nextNodeId: 's2-starday-arena',
      turns: {
        'turn-mafika-rules': {
          id: 'turn-mafika-rules',
          speakerName: 'Coach Mafika',
          speakerRole: 'Sparring Master · Sunstorm Wardens',
          text: '"WELCOME, INITIATES! Today isn’t about grudges or bruised noses—it’s about proving how four scholars move as one heart when the wind shifts! Three bouts, two of you in the ring at a time, and five minutes to catch your breath in between! Little Sprout and the other pilots won’t pull their punches, so neither should you. Hit the constructs, never the pilots! Want to study your opponents or fire up the bleachers before I strike the gong?"',
          isTopicHub: true,
          hubPrompt: 'Inspect the sparring constructs, rally your classmates in the stands, or step onto the chalk ring.',
          options: [
            {
              id: 'opt-starday-study-construct',
              label: 'Watch the warm-up bouts for the constructs’ weak points.',
              topicTag: 'Scout Constructs',
              skill: 'crafting',
              dc: 16,
              stayOnTurn: true,
              setsFlag: 's2_construct_studied',
              outcomes: {
                criticalSuccess:
                  'Dry branches burn, and a really solid hit jams the controls and leaves a construct clumsy until it is rebuilt. First bout is one shieldbearer, then a shieldbearer with a bladed partner, and the last is the bramble champion with three of them!',
                success:
                  'The constructs are only dry branches: fire hurts them, and a solid enough hit jams their controls.',
                failure:
                  'Fresh lacquer and bright ward-paint hide the construct’s internal joints, though Mafika gives you an approving nod for checking.',
              },
            },
            {
              id: 'opt-starday-amara-salute',
              label: '[Bonded with Amara] Exchange the Sunstorm Warden dawn-drill salute with Amara Kofi in the stands.',
              tone: 'Spirited',
              requiresFlag: 's1_bonded_amara',
              stayOnTurn: true,
              setsFlag: 's2_amara_cheered',
              outcomes: {
                success:
                  'Amara leaps onto the bench and returns the crisp two-finger salute, sparking a thunderous rhythmic stomp across the Sunstorm Warden section! "SHOW ’EM OUR DAWN FOOTWORK!" she roars, grinning from ear to ear.',
              },
            },
            {
              id: 'opt-starday-choose-style',
              label: 'Step into the sunlit chalk circle and announce your cohort’s style to the cheering campus!',
              nextTurnId: 'turn-starday-crowd',
              outcomes: {
                success:
                  'Coach Mafika lifts his heavy brass striker and lets the crowd hush for your cohort’s entrance.',
              },
            },
          ],
        },

        'turn-starday-crowd': {
          id: 'turn-starday-crowd',
          speakerName: 'Coach Mafika & Cheering Bleachers',
          speakerRole: 'Starday Exhibition Ring',
          text: 'Dozens of first-years—Kess with Pebble perched on her shoulder, Zahir lazily waving a teacup, Kweku taking playful wagers on how many rounds you’ll last—lean forward across the grass as Mafika calls out: "Show the Five Houses who you are!"',
          options: [
            {
              id: 'opt-starday-flair',
              label: 'Unleash a dazzling flourish of sparks, stances, and witty banter to thrill the entire bleachers!',
              tone: 'Flamboyant',
              skill: 'performance',
              dc: 16,
              checkAction: 'perform',
              concludesConversation: true,
              setsFlag: 's2_crowd_rallied',
              choice: {
                id: 's2_starday_style',
                value: 'flair',
                summary: 'Electrified the Starday bleachers with bold showmanship and arcane flair.',
                traits: ['charismatic', 'bold'],
                note: '{pc} turned the Starday exhibition into an unforgettable campus spectacle.',
              },
              outcomes: {
                criticalSuccess:
                  'The bleachers erupt into an absolute roar! Torin Skyflame pounds his breastplate like a drum, Kweku leaps to his feet cheering, and even Coach Mafika grins wide as he strikes the gong!',
                success:
                  'Cheers and bright applause sweep across all five House banners as the brass gong rings out!',
                failure:
                  'A sudden gust blows your theatrical cloak across your eyes, drawing warm, good-natured laughter as Mafika strikes the gong!',
              },
            },
            {
              id: 'opt-starday-discipline',
              label: 'Fall into a razor-sharp, silent four-point defensive formation and salute Coach Mafika crisply.',
              tone: 'Disciplined',
              skill: 'athletics',
              dc: 16,
              concludesConversation: true,
              setsFlag: 's2_crowd_rallied',
              choice: {
                id: 's2_starday_style',
                value: 'discipline',
                summary: 'Impressed faculty and students alike with crisp, disciplined Sunstorm Warden formation.',
                traits: ['disciplined', 'tactical'],
                note: '{pc} entered the Starday ring with calm, cohesive precision.',
              },
              outcomes: {
                criticalSuccess:
                  'An impressed hush falls over the sparring yard, followed by sharp, appreciative applause from every senior Warden present! Coach Mafika nods once—"Now THAT is form!"—and strikes the gong!',
                success:
                  'Your tight, steady stance draws admiring murmurs from the bleachers as the brass gong rings across the grass!',
                failure:
                  'Your spacing wobbles slightly on the damp grass, though Coach Mafika grins warmly and rings the opening gong!',
              },
            },
            {
              id: 'opt-starday-sportsmanship',
              label: 'Bow respectfully to the leshy pilot, the shieldbearer construct, and every classmate watching.',
              tone: 'Gracious',
              skill: 'diplomacy',
              dc: 16,
              concludesConversation: true,
              setsFlag: 's2_crowd_rallied',
              choice: {
                id: 's2_starday_style',
                value: 'gracious',
                summary: 'Won campus admiration by honoring both opponents and spectators with generous sportsmanship.',
                traits: ['gracious', 'humble'],
                note: '{pc} embodied Sunbough’s cooperative spirit inside the sparring ring.',
              },
              outcomes: {
                criticalSuccess:
                  'The tiny leshy pilot beams so brightly that daisies literally sprout from its leafy crown, bowing deeply in return as Silken-Dawn Nyala and the entire Verdant Canopy section burst into cheers!',
                success:
                  'Your gracious bow wins warm applause from every corner of the yard before the brass gong sounds!',
                failure:
                  'The shieldbearer construct creaks stiffly in return as Coach Mafika laughs—"Save the bows for after you dodge its left hook!"—and strikes the gong!',
              },
            },
          ],
        },
      },
    },

    's2-starday-arena': {
      id: 's2-starday-arena',
      type: 'combat',
      title: 'Starday Tournament: First Bout',
      location: 'Sunbough Sparring Field',
      restAvailability: 'none',
      restReason: 'Coach Mafika allows five minutes between bouts: time for a healing spell, not for Treat Wounds.',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.stardayArena),
      victoryFlag: 's2_starday_bout1',
      victoryNarration:
        'The leshy in the shieldbearer’s ribs throws up both leaves in surrender and the hedge erupts in good-natured booing. Coach Mafika holds up one finger, then two. "Five minutes! Then the next pair!"',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-starday-arena-2',
    },

    's2-starday-arena-2': {
      id: 's2-starday-arena-2',
      type: 'combat',
      title: 'Starday Tournament: Second Bout',
      location: 'Sunbough Sparring Field',
      restAvailability: 'none',
      restReason: 'Coach Mafika allows five minutes between bouts: time for a healing spell, not for Treat Wounds.',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.stardayArena2),
      victoryFlag: 's2_starday_bout2',
      victoryNarration:
        'The sicklehand folds up like a dropped deckchair and its pilot tumbles out laughing. Behind the hedge, something much larger is being dragged into place. "Five minutes!" calls Coach Mafika, enjoying this far too much.',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-starday-arena-3',
    },

    's2-starday-arena-3': {
      id: 's2-starday-arena-3',
      type: 'combat',
      title: 'Starday Tournament: Final Bout',
      location: 'Sunbough Sparring Field',
      restAvailability: 'full',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.stardayArena3),
      victoryFlag: 's2_starday_won',
      victoryNarration:
        'The bramble champion goes down on one knee, and its pilot climbs out to shake every hand on your team. Torin Skyflame vaults the railing to clap your shoulders while Coach Mafika hangs the Starday laurel on your cohort’s banner and presses a small black stone hound into your palm.',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-term-hub',
    },

    's2-tattoo-ritual': {
      id: 's2-tattoo-ritual',
      type: 'exploration',
      title: 'The Living-Ink Ward Ritual',
      location: 'Cascade Weavers Study Terrace',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'short_only',
      narration:
        'Under a canopy of swaying fern lanterns overlooking the ring-canal, Senior Weaver Instructor Koride prepares a delicate multi-caster ritual to weave protective botanical ink onto a visiting Kafira envoy’s cloak. Beside the copper brazier, chaotic occult prodigy Sadia Omen hovers with chalk-dusted fingers, muttering counter-harmonics under her breath. Your cohort must harmonize primal and arcane resonance across three precise stages.',
      allowExplorationActivityPick: false,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Complete at least two ritual harmonization steps to stabilize the living ink.',
      hotspots: [
        {
          id: 'hs-ritual-pigment',
          label: 'Balance the Scarlet-Cap & Indigo Pigment',
          description:
            'Stir the glowing herbal resin at exact tempo so the arcane binding does not curdle.',
          skill: 'crafting',
          dc: 22,
          timeMinutes: 20,
          lootFound: {
            name: 'Potion of Leaping',
            gpValue: 21,
            description: 'A cloudy side-batch of the pigment. It tastes dreadful and works perfectly.',
            equipmentSourceId: 'equipment:rzEQvcWfhR3T4FNd',
          },
          setFlagOnSuccess: 's2_ritual_pigment_pure',
          outcomes: {
            criticalSuccess:
              'The ink shimmers like liquid gold-emerald; Instructor Koride beams with sheer delight, noting that the scarlet-cap oil you harvested in orientation week sings in perfect harmony with her indigo base!',
            success:
              'The pigment settles into a smooth, luminous sheen ready for the primary sigil.',
            failure:
              'A puff of sharp blue smoke forces a brief pause before Koride steadies the bowl with a flick of her wand.',
          },
        },
        {
          id: 'hs-ritual-chant',
          label: 'Anchor the Secondary Harmonic Cadence',
          description:
            'Maintain an unbroken magical resonance while Koride traces the warding spiral across the envoy’s cloak.',
          skill: 'arcana',
          dc: 22,
          timeMinutes: 20,
          setFlagOnSuccess: 's2_ritual_harmony_held',
          lootFound: {
            name: 'Scroll of Feather Fall & Lesser Antidote',
            gpValue: 10,
            description: 'Practical field token gifted by Instructor Koride after the ritual.',
          },
          outcomes: {
            criticalSuccess:
              'Your cadence locks into flawless resonance—every fern lantern flares emerald for a heartbeat as the ward seals permanently! Koride presses a scroll tube and antidote phial into your hand in gratitude.',
            success:
              'The warding spiral settles crisply into the woven cloth without a single flicker, earning warm praise from Koride.',
            failure:
              'The resonance wobbles near the final verse, leaving the ward slightly dimmer—yet still sturdy enough to pass muster.',
          },
        },
        {
          id: 'hs-ritual-primal',
          label: 'Ground Excess Energy into the Banyan Roots',
          description:
            'Channel surplus primal sparks safely into the terraced soil beneath the study pavilion.',
          skill: 'nature',
          dc: 22,
          timeMinutes: 15,
          setFlagOnSuccess: 's2_ritual_grounded',
          outcomes: {
            criticalSuccess:
              'Golden blossoms unfurl instantaneously along every terrace planter—and through the living roots you briefly sense a strange hollow echo far below the island’s stone foundation!',
            success:
              'Small golden blossoms unfurl along the terrace planters as surplus magic dissipates harmlessly.',
            failure:
              'A harmless static snap ruffles everyone’s hair, drawing delighted laughter from Sadia Omen.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_MAPS.campusOverview.url,
        aspectRatio: '3 / 4',
        startXPct: 48,
        startYPct: 36,
        ambientHint: 'Fern lanterns sway above the stone pavilion while liquid emerald ink shimmers in the copper bowl.',
        markers: [
          {
            id: 'mk-ritual-koride',
            label: 'Speak with Instructor Koride',
            subtitle: 'Ask About Living Ink & Island Foundations',
            kind: 'conversation',
            xPct: 54,
            yPct: 33,
            npcName: 'Instructor Koride',
            npcRole: 'Senior Ritualist · Cascade Weavers',
            inlineDialogue: {
              greeting:
                'Koride wipes a streak of glowing indigo from her cheek and grins warmly. "Steady hands, steady voices—that is the whole secret of cooperative ritual craft! While the pigment cools, ask me anything you like about Cascade Weavers magic... or those fascinating subterranean beetles!"',
              options: [
                {
                  id: 'inl-koride-old-scholars',
                  label: 'Ask whether any former Sunbough earth-mage ever combined insect-herding with foundation stonecraft.',
                  skill: 'society',
                  dc: 15,
                  stayOnTurn: true,
                  setsFlag: 's2_koride_maren_hint',
                  outcomes: {
                    criticalSuccess:
                      'Koride’s smile falters for the first time all afternoon. "Oh... oh, I hope not. Twenty years back, a dazzling earth-shaping student named Maren Stonevein failed their final masking review after refusing to work with their cohort. They stormed off the island swearing we’d forgotten what true mastery looked like. Nobody has heard from them since..."',
                    success:
                      'Koride frowns thoughtfully. "Now that you mention it, an embittered earth-shaping initiate vanished from campus decades ago after a bitter Masking dispute. Lore-Keeper Tunde knows the full story."',
                    failure:
                      'Koride shakes her head. "Earth-shaping and entomology rarely mix—whoever is behind these outbreaks is improvising recklessly."',
                  },
                },
                {
                  id: 'inl-koride-weavers',
                  requiresFlag: 's1_interview_weavers',
                  label: 'Mention your admission vow to weave arcane theory and primal craft together.',
                  stayOnTurn: true,
                  setsFlag: 's2_koride_respect',
                  outcomes: {
                    success:
                      'Koride’s eyes sparkle. "Tunde told me about your interview! Watching you harmonize primal scarlet-cap oil with arcane warding ink proves it wasn’t empty talk. My study door is always open to your cohort."',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-ritual-pigment',
            label: 'Resin & Pigment Brazier',
            kind: 'skill_check',
            xPct: 43,
            yPct: 37,
            hotspotId: 'hs-ritual-pigment',
          },
          {
            id: 'mk-ritual-chant',
            label: 'Harmonic Warding Circle',
            kind: 'skill_check',
            xPct: 48,
            yPct: 41,
            hotspotId: 'hs-ritual-chant',
          },
          {
            id: 'mk-ritual-roots',
            label: 'Terrace Banyan Planters',
            kind: 'skill_check',
            xPct: 52,
            yPct: 40,
            hotspotId: 'hs-ritual-primal',
          },
        ],
      },
      returnNodeId: 's2-term-hub',
      nextNodeId: 's2-term-hub',
      nextLabel: 'Return to Campus Schedule',
    },

    's2-peer-evening': {
      id: 's2-peer-evening',
      type: 'downtime',
      title: 'Spirit-Mask Carving Night in Spire Dormitory',
      location: 'Spire Dormitory · Central Mosaic Lounge',
      backdropUrl: SUNBOUGH_MAPS.spireDormitory.url,
      narration:
        'Fragrant cedar curls, clay bowls of lapis and ochre pigment, and steaming pots of spiced hibiscus tea cover every table in Spire Dormitory on the eve of the First Masking Ceremony. Tomorrow each initiate steps onto Tireless Auditorium’s dais wearing a hand-carved spirit mask symbolizing their bond with magic and community. Sit beside your classmates as chisels tap late into the warm river night.',
      vignettes: [
        {
          id: 'vig-s2-torin',
          title: 'Wind-Runes & Bold Stories with Torin Skyflame',
          npcId: 'torin-skyflame',
          npcName: 'Torin Skyflame',
          npcRole: 'Rooftop Daredevil · Monsoon Scribes (Dwarf)',
          location: 'Spire Dormitory Craft Bench',
          setup:
            'Still clanking cheerfully in half-buckled scale mail, Torin carves bold storm-hawk feathers into his cedar mask with strokes far too vigorous for fine joinery—yet somehow the lines look magnificent.',
          prompt:
            '"Ha! Look at these shavings fly! Everybody says a spirit mask should reflect quiet inner poise—me? I want mine to laugh right into a monsoon gale! Tell me straight: what beast or symbol are you carving into yours, and what dare are we pulling off once we survive First Term?"',
          responses: [
            {
              id: 'resp-torin-dare',
              label: 'Match his grin and challenge him to a rooftop wind-line race once the campus mysteries are solved.',
              tone: 'Daring',
              reply:
                'Torin lets out a booming laugh that rattles the tea saucers! "NOW we’re talking! You’ve got gale-wind in your bones! Come exam week, cram with me—I’ll push you through three Monsoon Scribes drills in the time everyone else takes for two!"',
              setsFlag: 's2_bonded_torin',
              choice: {
                id: 's2_mask_meaning',
                value: 'torin-daring',
                summary: 'Matched Torin Skyflame’s fearless energy over spirit-mask carving.',
                scope: 'character',
                traits: ['bold', 'spirited'],
                note: '{pc} traded wind-mage boasts and dares with Torin Skyflame.',
              },
            },
            {
              id: 'resp-torin-craft',
              label: 'Show him how to follow the cedar grain cleanly without snapping the delicate beak curve.',
              tone: 'Steady',
              reply:
                'Torin peers closely, slows his chisel for once, and lets out a low whistle as the curve gleams smooth. "Well I’ll be—patience actually works! Thanks, friend. Remind me to listen to you before my next balcony jump!"',
              setsFlag: 's2_bonded_torin',
              choice: {
                id: 's2_mask_meaning',
                value: 'torin-steady',
                summary: 'Helped Torin Skyflame refine his storm-hawk spirit mask with patient craft.',
                scope: 'character',
                traits: ['patient', 'crafty'],
              },
            },
            {
              id: 'resp-torin-starday',
              requiresFlag: 's2_starday_won',
              label: 'Thank him for cheering louder than the whole Sparring Field during the Starday construct bout.',
              tone: 'Warm',
              reply:
                'Torin beams with fierce dwarf pride, clapping your back hard enough to rattle your teeth. "Are you kidding?! Watching you outmaneuver Coach Mafika’s cedar brute was better than a mountain lightning storm! Any time you need a flank guard, yell my name!"',
              setsFlag: 's2_bonded_torin',
              choice: {
                id: 's2_mask_meaning',
                value: 'torin-comrade',
                summary: 'Celebrated the Starday victory and forged a staunch rivalry-turned-friendship with Torin Skyflame.',
                scope: 'character',
                traits: ['loyal', 'brave'],
              },
            },
          ],
        },

        {
          id: 'vig-s2-sadia',
          title: 'Eerie Omens & Chalk Spirals with Sadia Omen',
          npcId: 'sadia-omen',
          npcName: 'Sadia Omen',
          npcRole: 'Occult Chaos Magnet · Cascade Weavers',
          location: 'Spire Dormitory Lantern Alcove',
          setup:
            'Sadia’s spirit mask has three mismatched eyes painted in shimmering violet lacquer; a harmless spark of cold blue static dances around her silver bangle as she whispers in Aklo to stop her varnish from bubbling.',
          prompt:
            '"Don’t touch the violet brush unless you want to hear Tuesday’s weather forecast in reverse," Sadia says brightly, tilting her head with uncanny focus. "Funny thing—my occult pendulum hasn’t pointed north since last night. It keeps pulling straight down toward Tireless Auditorium’s floorboards. Think something weird is planning to crash our Masking Ceremony?"',
          responses: [
            {
              id: 'resp-sadia-listen',
              label: 'Take her uncanny warning seriously and compare notes on the subterranean limestone clues.',
              tone: 'Perceptive',
              reply:
                'Sadia’s erratic grin melts into genuine gratitude. "Oh—you actually listened instead of calling me dramatic! Most people just wait for me to set a curtain on fire. Here—keep your boots braced tomorrow near the auditorium aisle. And if Cascade Weavers studies ever tangle you up, let me lend you a little chaotic luck!"',
              setsFlag: 's2_bonded_sadia',
              choice: {
                id: 's2_mask_meaning',
                value: 'sadia-omen',
                summary: 'Heeded Sadia Omen’s eerie occult warning ahead of the First Masking Ceremony.',
                scope: 'character',
                traits: ['open-minded', 'vigilant'],
                note: '{pc} took Sadia Omen’s unsettling intuition seriously.',
              },
            },
            {
              id: 'resp-sadia-humor',
              label: 'Laugh warmly at her three-eyed mask design and ask which of her eleven languages she uses for exam curses.',
              tone: 'Playful',
              reply:
                'Sadia cackles delightedly, accidentally making two teacups levitate an inch off the table. "Mostly Infernal for algebra and Sylvan for botany! Honestly, if you don’t laugh at cosmic chaos, it eats your homework anyway. Save me a seat near the back pew tomorrow!"',
              setsFlag: 's2_bonded_sadia',
              choice: {
                id: 's2_mask_meaning',
                value: 'sadia-kinship',
                summary: 'Shared chaotic laughter and occult banter with Sadia Omen.',
                scope: 'character',
                traits: ['humorous', 'curious'],
              },
            },
            {
              id: 'resp-sadia-grounding',
              label: 'Gently help her ground the stray static around her varnish saucer so the mask dries cleanly.',
              tone: 'Calm',
              reply:
                'The violet shimmer settles into a gorgeous starry sheen. Sadia blinks in wonder: "Whoa... smooth as river glass! You’ve got a calming anchor about you—never lose that when the weird stuff hits."',
              setsFlag: 's2_bonded_sadia',
              choice: {
                id: 's2_mask_meaning',
                value: 'sadia-anchor',
                summary: 'Steadied Sadia Omen’s volatile occult lacquer with calm precision.',
                scope: 'character',
                traits: ['steady', 'kind'],
              },
            },
          ],
        },

        {
          id: 'vig-s2-ndali',
          title: 'River-Croc Company with Ndali Whisperbone',
          npcId: 'ndali-whisperbone',
          npcName: 'Ndali Whisperbone',
          npcRole: 'Bone-Whisper Augur · Chroniclers’ Hearth',
          location: 'Spire Dormitory North Courtyard Steps',
          setup:
            'Ndali paints delicate pale-gold ripples onto a graceful river-heron mask while her fuzzy two-foot river-croc, Miri, dozes contentedly across her slippers, humming softly whenever Ndali hums.',
          prompt:
            '"My family back home wanted me to inherit ledgers, silk gowns, and neat little marriages," Ndali murmurs, tracing the heron’s eye with a fine brush. "Coming to Sunbough was the first choice that was truly mine. When you put on your mask tomorrow, are you stepping away from an old shadow—or stepping toward a new promise?"',
          responses: [
            {
              id: 'resp-ndali-promise',
              label: '"Toward a new promise—one we get to write alongside friends who chose to be here."',
              tone: 'Heartfelt',
              reply:
                'Ndali smiles softly, and Miri lets out a tiny contented chirp. "I like that answer very much. Leaving home is frightening, yet evenings like this make it feel completely right. If Chroniclers’ Hearth archives ever overwhelm you, come sit beside me—we’ll turn missteps into steady notes together."',
              setsFlag: 's2_bonded_ndali',
              choice: {
                id: 's2_mask_meaning',
                value: 'ndali-promise',
                summary: 'Shared quiet reflections on choosing one’s own destiny with Ndali Whisperbone.',
                scope: 'character',
                traits: ['thoughtful', 'aspirational'],
                note: '{pc} connected deeply with Ndali Whisperbone on the eve of the First Masking.',
              },
            },
            {
              id: 'resp-ndali-library-vow',
              requiresFlag: 's2_ndali_vision_heard',
              label: 'Bring up the sorrowful echo she sensed beneath the Tree-Stump Library—and promise you’ll seek the truth below.',
              tone: 'Resolute',
              reply:
                'Ndali’s hand steadies over the heron mask. "Thank you for remembering that sorrow, not just the danger. Whoever is carving through the limestone below us forgot what it felt like to belong here. Promise me you’ll listen to their story—if they give you the chance."',
              setsFlag: 's2_bonded_ndali',
              choice: {
                id: 's2_mask_meaning',
                value: 'ndali-mercy',
                summary: 'Promised Ndali Whisperbone to listen for the tragic human story beneath the library tunnels.',
                scope: 'character',
                traits: ['compassionate', 'perceptive'],
                dmHook: 'Echoes powerfully during the Basalt Shade confrontation in Chapter 3.',
              },
            },
            {
              id: 'resp-ndali-miri',
              label: 'Offer Miri a tiny dried river-minnow treat and ask Ndali about the paper lantern kites she flies at dusk.',
              tone: 'Warm',
              reply:
                'Ndali’s face lights up with unguarded joy as Miri snaps up the treat delicately. "Oh, you remembered my kites! After the Masking Ceremony, come fly lanterns on the spire lawn with us—I’ll teach you my grandmother’s twilight melody."',
              setsFlag: 's2_bonded_ndali',
              choice: {
                id: 's2_mask_meaning',
                value: 'ndali-joy',
                summary: 'Lifted Ndali Whisperbone’s spirits by befriending Miri and asking about her dusk lantern kites.',
                scope: 'character',
                traits: ['gentle', 'warm'],
              },
            },
          ],
        },

        {
          id: 'vig-s2-kweku',
          title: 'Endgame Strategy & Stories with Kweku Talespin',
          npcId: 'kweku-talespin',
          npcName: 'Kweku Talespin',
          npcRole: 'Eclectic Researcher & Game Host · Chroniclers’ Hearth',
          location: 'Spire Dormitory Game Table',
          setup:
            'Kweku has somehow carved an ornate owl mask, laid out a 400-year-old river-trade strategy board, and stacked six open reference books into a fortress around his elbows—all while beaming like the happiest host in Kafira.',
          prompt:
            '"Aha! Pull up a stool—five minutes before lacquer dries is the *exact* right window for a blitz opening of River-Barge Gambit! Speaking of gambits, did you know the founder of Chroniclers’ Hearth once debated a sphinx for seven hours over the proper rules of turn order? Anyway—what’s your cohort’s winning strategy for surviving the rest of Book One?"',
          responses: [
            {
              id: 'resp-kweku-game',
              label: 'Accept his five-minute blitz challenge and trade clever tactical openings across the carved board.',
              tone: 'Clever',
              reply:
                'Kweku’s eyes widen as you spring a crisp three-move river blockade. "WHOA! A Crescent-Canal sacrifice?! Nobody pulls that off on their first game! Alright—you have permanent VIP seats at my biweekly game-and-cram table. Stick with me and you’ll never feel fatigue cramming Chroniclers’ Hearth lore!"',
              setsFlag: 's2_bonded_kweku',
              choice: {
                id: 's2_mask_meaning',
                value: 'kweku-strategist',
                summary: 'Impressed Kweku Talespin across his 400-year-old strategy board on Mask Carving Night.',
                scope: 'character',
                traits: ['tactical', 'witty'],
                note: '{pc} earned a permanent chair at Kweku Talespin’s board-game and study table.',
              },
            },
            {
              id: 'resp-kweku-tangent',
              label: 'Cheerfully ask him to tell the full sphinx-debate story while you paint the trim on your masks.',
              tone: 'Enthusiastic',
              reply:
                'Kweku practically glows with joy, launching into animated voices for both the chronicler and the indignant sphinx while passing around warm sesame biscuits. Two hours vanish in pure laughter—and your mask trim dries spotless!',
              setsFlag: 's2_bonded_kweku',
              choice: {
                id: 's2_mask_meaning',
                value: 'kweku-storyteller',
                summary: 'Delighted Kweku Talespin by diving gladly into his marathon scholarly storytelling.',
                scope: 'character',
                traits: ['curious', 'sociable'],
              },
            },
            {
              id: 'resp-kweku-lore',
              label: 'Ask Kweku’s encyclopedic memory what old campus legends mention tunnels under the Tree-Stump Library.',
              tone: 'Investigative',
              reply:
                'Kweku snaps his fingers immediately! "Oh, I read a footnote about that last Tuesday! Three hundred years ago, before the current library floor was laid, river-masons built an aquifer spring-vault down there—and rumor says an expelled apprentice holed up in it twenty years ago. Keep that in your pocket!"',
              setsFlag: 's2_bonded_kweku',
              choice: {
                id: 's2_mask_meaning',
                value: 'kweku-historian',
                summary: 'Tapped Kweku Talespin’s encyclopedic memory for legends of the aquifer vault beneath the library.',
                scope: 'character',
                traits: ['scholarly', 'prepared'],
              },
            },
          ],
        },

        {
          id: 'vig-s2-kess-checkin',
          title: 'First-Term Check-In with Kess Bonewhisper',
          npcId: 'kess-bonewhisper',
          npcName: 'Kess Bonewhisper',
          npcRole: 'Bonekeeper-in-Training · Monsoon Scribes (Hyena-Kin)',
          location: 'Spire Dormitory Hearth Corner',
          setup:
            'Kess holds up a carefully sanded wild-dog mask dotted with bright ochre spots, far steadier than the nervous initiate you met in Orientation Week, while Pebble naps peacefully beside a bowl of grain.',
          prompt:
            '"Look—not a single smudge on the paint! I still get butterflies before big ceremonies, yet looking around this lounge tonight... I finally feel like I belong here. Thank you for walking this first term beside us."',
          responses: [
            {
              id: 'resp-kess-toast',
              label: 'Raise your mug of hibiscus tea to Kess, Pebble, and every Spire Dormitory friend stepping onto the dais tomorrow.',
              tone: 'Warm',
              reply:
                'Kess beams and clinks her wooden mug gently against yours. "To Spire Dormitory—and to making it through whatever tomorrow throws at us together!"',
              setsFlag: 's2_bonded_kess_mask',
              choice: {
                id: 's2_mask_meaning',
                value: 'kess-fellowship',
                summary: 'Celebrated Kess Bonewhisper’s newfound confidence with a toast on Mask Carving Eve.',
                scope: 'character',
                traits: ['loyal', 'warm'],
              },
            },
            {
              id: 'resp-kess-ch1-callback',
              requiresFlag: 's1_bonded_kess',
              label: 'Remind her how far she’s come since that nervous night in Orientation Week—her savannah clan would be bursting with pride.',
              tone: 'Heartfelt',
              reply:
                'Kess blinks back a happy tear and hugs her mask tight. "Having friends like you changed everything. I wrote home yesterday and put your cohort’s names right on the first page!"',
              setsFlag: 's2_bonded_kess_mask',
              choice: {
                id: 's2_mask_meaning',
                value: 'kess-pride',
                summary: 'Honored Kess Bonewhisper’s growth from nervous initiate to proud masked scholar.',
                scope: 'character',
                traits: ['compassionate', 'loyal'],
              },
            },
          ],
        },
      ],
      nextNodeId: 's2-term-hub',
      nextLabel: 'Finish Polishing Your Spirit Masks',
    },

    's2-masking-combat': {
      id: 's2-masking-combat',
      type: 'combat',
      title: 'First Masking Ceremony Ambush',
      location: 'Tireless Auditorium · Ceremonial Dais',
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Full overnight rest in Spire Dormitory before dressing in ceremonial robes for the First Masking.',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK1_ENCOUNTER_MAP.maskingHall),
      victoryFlag: 's2_masking_defended',
      noticesSeedOnVictoryId: 'seed-stone-phasing-sign',
      victoryNarration:
        'Beneath the vaulted timber ceiling of Tireless Auditorium, the colossal beetle crashes onto the flagstones between the curved wooden pews while the last flash beetle and centipede fall silent. Sadia Omen exhales—"Told you my pendulum wasn’t lying!"—while Amara, Kess, and Silken-Dawn Nyala help rattled first-years to their feet.\n\nFaculty mentors rush to the dais, then freeze as Lore-Keeper Tunde Osei brushes crisp powdered limestone from the giant beetle’s mandibles. "Someone reshaped solid bedrock to force these creatures straight into our ceremonial hall," he says grimly, looking straight at your masked cohort. "Tomorrow at dawn, we open the root-bound hatch beneath the Tree-Stump Library—and yours is the one cohort I trust to descend."',
      allowPostCombatRecovery: true,
      nextNodeId: 's2-debrief',
    },

    's2-debrief': {
      id: 's2-debrief',
      type: 'debrief',
      title: 'Masked Scholars of the Sunbough Collegium',
      location: 'Tireless Auditorium · Council Gallery',
      baseSummary:
        'Your cohort earned its First Masking laurels under fire—debating campus mysteries with Lore-Keeper Tunde and Instructor Koride, saving the Dining Hall Kitchen and Tree-Stump Library, shining before cheering peers in Coach Mafika’s Starday exhibition, carving your spirit masks with Spire Dormitory friends, and defending Tireless Auditorium from a subterranean ambush. Return to the Sunbough Campus Hub to record your Spirit Masks in the Mask Workshop, advance your Academia Branch levels, and level up to Level 3.',
      xpAward: 540,
      goldAwardPerPc: 20,
      reputationAward: 5,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Next in Chapter 3 (Stone-Cast Shadows & Campus Defense): Gather with faculty and Spire Dormitory allies at the root-bound cellar hatch, descend into the Infested Caverns beneath the Tree-Stump Library to confront former initiate Maren Stonevein (the Basalt Shade), and rally on Welcome Walk against diving griffons.',
    },
  },
};
