import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK2_ENCOUNTER_MAP } from './encountersBook2';
import { SUNBOUGH_BOOK2_MAPS } from './maps';
import { SUNBOUGH_TRAP_SCENES } from './trapScenes';

/**
 * Book 2, Chapter 2B: Trials of Kafira — Commissions 7–10 (Levels 6 -> 7).
 * Session 6 of Canopy of a Thousand Voices.
 *
 * Escalates the Kafira civic arc into four major outer-ring and wilds crises:
 *  7. Fiery Debt (Cliffside Forge, boulder deadfall, Fireskin Minotaurs, deep Furnace-Pot Uba parley & peaceful sponsorship bypass)
 *  8. Trouble from the Skies (Cascade Falls, Herder Ibi, wing-bolt healing, Draconic parley / goat-bait nonlethal Jungle Drake relocation)
 *  9. Finding the Marsh Queen (Thieves' Swamp, Old Thrasher brass whistle bypass, vain river dragon Vesper-Scale parley, nonlethal arrest & Kriki mercy redemption + bismuth leopard recovery)
 * 10. Carving Trouble (Woodcarver Gona sun-chisel blueprints, Assassin & Giant Eagle ambush, Flooded Manor side-gate key)
 */
export const SUNBOUGH_SESSION_6_TRIALS_OF_KAFIRA: SessionModule = {
  id: 'sunbough-s6-trials-of-kafira',
  schemaVersion: 2,
  sessionNumber: 6,
  title: 'Trials of Nantambu (Civic Board II)',
  subtitle: 'Book 2, Chapter 2B · Furnace-Pot Uba, Cascade Falls, Thieves’ Swamp & Woodcarver Gona',
  golarionRegion: 'Nantambu Outer Ring, Northwest Cliffs, Cascade Falls & Thieves’ Swamp',
  levelRange: { min: 6, max: 7 },
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'High Chronicler Sefu & Bell-Captain Ayo',
  summary:
    'Tackle Nantambu’s four escalating outer-ward crises: parley with cheated pyromancer Furnace-Pot Uba inside his cliffside forge, relocate nesting Jungle Drakes at Cascade Falls without bloodshed, arrest Marsh Queen Lady Frog-Foot alive in Thieves’ Swamp to hear her shocking testimony about Magistrate-Mayor Asani, and rescue Woodcarver Gona from a serpentfolk assassin!',
  continuityNotes:
    'Follows up on the bismuth leopard from Commission 5, the sun-chisel clue from Session 4’s Wood Construct, and the Marsh Queen’s frog-kin lockpick from Mada’s Menagerie. Unlocks Session 7’s night infiltration of Magistrate-Mayor Asani’s Flooded Manor.',
  foreshadowingSeeds: [
    {
      id: 'seed-b2-impostor-mayor',
      title: 'The Impostor Wearing Magistrate-Mayor Asani’s Face',
      hintText:
        'Lady Frog-Foot’s sworn confession reveals that her mysterious emerald-sealed patron is posing as Magistrate-Mayor Asani himself inside his deliberately flooded east-ring estate.',
      originSession: 6,
      status: 'seeded',
      triggerFlag: 's6_swamp_complete',
    },
    {
      id: 'seed-b2-manor-side-key',
      title: 'Woodcarver Gona’s Side-Gate Key & Flood Blueprint',
      hintText:
        'Master artisan Gona hands over the iron garden key and architectural notes for Asani’s Flooded Manor—exposing where the canal walls were breached and warning of an assassin’s serpent-knot writ.',
      originSession: 6,
      status: 'seeded',
      triggerFlag: 's6_woodcarver_saved',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s6-uba-mercy',
      question:
        'Furnace-Pot Uba’s bitterness began with a genuine injustice—a brilliant artisan turned away from the Collegium and cheated on a forge contract. Did your cohort fight fire with fire, or prove Magaambya owns up to its mistakes?',
      requiresFlag: 's6_uba_resolved_peacefully',
      priority: 14,
      dmNote: 'Celebrates peaceful sponsorship/restitution resolution with Furnace-Pot Uba.',
    },
    {
      id: 'refl-s6-kriki-mercy',
      question:
        'Calling the Marsh Queen by her true name—Kriki—and honoring the Chime-Ringer nonlethal warrant turned a ruthless syndicate boss into Nantambu’s star witness. When is mercy stronger than punishment?',
      requiresFlag: 's6_kriki_redeemed',
      priority: 13,
      dmNote: 'Highlights the nonlethal Marsh Queen redemption arc.',
    },
    {
      id: 'refl-s6-drakes-moved',
      question:
        'Relocating two fierce Jungle Drakes and their clutch of three eggs across Cascade Falls took patience, courage, and empathy. How does protecting Nantambu’s wild neighbors reflect the Collegium’s oldest vows?',
      requiresFlag: 's6_drakes_relocated',
      priority: 11,
      dmNote: 'Rewards nonlethal environmental stewardship at Cascade Falls.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's6-uba-parley',
      defaultTargetId: 's6-uba-combat',
      targetNodeId: 's6-uba-peaceful-wrap',
      requiresFlag: 's6_uba_resolved_peacefully',
      label: 'Reconcile Furnace-Pot Uba Through Provisional Admission or Restitution (Full 120 XP Bypass)',
      xpReward: 120,
    },
    {
      fromNodeId: 's6-cascade-falls-parley',
      defaultTargetId: 's6-drakes-combat',
      targetNodeId: 's6-drakes-peaceful-wrap',
      requiresFlag: 's6_drakes_relocated',
      label: 'Relocate the Nesting Jungle Drakes & Clutch Safely Without Bloodshed (Full 80 XP Bypass)',
      xpReward: 80,
    },
    {
      fromNodeId: 's6-swamp-entry',
      defaultTargetId: 's6-thrasher-combat',
      targetNodeId: 's6-swamp-lieutenants-combat',
      requiresFlag: 's6_thrasher_whistled',
      label: 'Sound the Brass Swamp Whistle & Skirt Past Old Thrasher (Full 80 XP Bypass)',
      xpReward: 80,
    },
    {
      fromNodeId: 's6-dragonfly-bridge-parley',
      defaultTargetId: 's6-swamp-court-combat',
      targetNodeId: 's6-frog-foot-confrontation',
      requiresFlag: 's6_vesper_charmed',
      label: 'Win Over Vain River Dragon Vesper-Scale & Walk Past the Bridge Guard (Full 80 XP Bypass)',
      xpReward: 80,
    },
  ],
  startNodeId: 's6-escalation-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-23T00:00:00.000Z',
  nodes: {
    // ── OPENING COUNCIL: "PAY YOUR DEBTS" AT WELCOME ARCH ────────────────────

    's6-escalation-briefing': {
      id: 's6-escalation-briefing',
      type: 'conversation',
      title: 'Scorched Letters on the Welcome Arch',
      location: 'The Magaambya · Welcome Arch Courtyard',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'full',
      introNarration:
        'Dawn breaks over Magaambya Island to the acrid tang of alchemical phosphorus. Overnight, someone burned three-foot-tall glowing letters across the sandstone lintel of the Welcome Arch: **"PAY YOUR DEBTS, HIGH CROWS."**\n\nBeneath the smoldering stone, **High Chronicler Sefu**, **Bell-Captain Ayo**, and **Lore-Keeper Tunde Osei** spread four urgent dispatches across a folding table—every single thread from Book 2’s first civic term suddenly snapping taut at once.',
      startTurnId: 'turn-s6-council-1',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-trials-hub',
      turns: {
        'turn-s6-council-1': {
          id: 'turn-s6-council-1',
          speakerName: 'High Chronicler Sefu',
          speakerRole: 'Learned One & Grand Chronicler',
          text: '"Four crises demand seasoned Level 6 Conversants," Sefu says gravely, laying down four sealed wax tokens. "First, that scorched message bears the alchemical signature of **Furnace-Pot Uba**, a brilliant pyromancer rejected by our admissions board three winters ago—and recently cheated out of a large kiln contract. Second, **Professor Hissara** wrote pleading for peaceful help relocating nesting **Jungle Drakes** at Cascade Falls. Third, Bell-Captain Ayo has finally mapped **Lady Frog-Foot’s** hideout in **Thieves’ Swamp**—and we need her **alive** to name her patron! Fourth, once you track the Storeroom Wood Construct’s sun-chisel mark to **Woodcarver Gona**, stay sharp."',
          options: [
            {
              id: 'opt-s6-ask-uba',
              label: '[Investigate] Ask Sefu and Tunde what really happened with Furnace-Pot Uba’s Collegium rejection and debt.',
              topicTag: 'Furnace-Pot Uba',
              skill: 'diplomacy',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's6_uba_archive_read',
              outcomes: {
                criticalSuccess:
                  'Tunde sighs heavily and hands you a dusty admissions slip: "Uba’s fire-craft was extraordinary, yet a pompous junior examiner mocked his street accent and misplaced his tuition sponsorship! If you bring this signed **Provisional Admission Sponsorship**—or clear his 150 gp kiln debt—you might win a brilliant ally instead of fighting a desperate man!"',
                success:
                  'Tunde confirms Uba was genuinely wronged by a careless clerk—offering him formal redress or provisional sponsorship could defuse the whole standoff without bloodshed!',
                failure:
                  'Sefu notes only that Uba’s anger feels painfully personal—keep your ears open inside his forge before drawing steel.',
              },
            },
            {
              id: 'opt-s6-ask-warrant',
              label: '[Society/Law] Ask Bell-Captain Ayo about the Marsh Queen’s nonlethal arrest warrant and her true name.',
              topicTag: 'Lady Frog-Foot',
              skill: 'society',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's6_kriki_dossier_read',
              outcomes: {
                success:
                  'Bell-Captain Ayo taps a creased watch dossier: "Long before she called herself **Lady Frog-Foot**, she was an orphaned dock-runner named **Kriki** who stole bread for flood-orphans. Also—two marsh boatmen swear her crocodile pet **Old Thrasher** obeys a **brass two-tone swamp whistle**!"',
                failure:
                  'Ayo stresses one rule above all: "Bring Lady Frog-Foot out alive in civic restraints—dead bosses can’t testify against whoever wears that emerald serpent seal!"',
              },
            },
            {
              id: 'opt-s6-inspect-scorch',
              label: '[Crafting/Arcana] Examine the glowing phosphorus scorch-marks across the Welcome Arch lintel.',
              topicTag: 'Alchemical Clues',
              skill: 'crafting',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's6_phosphorus_analyzed',
              outcomes: {
                criticalSuccess:
                  'Brilliant forensic eye! The blazing letters were painted with slow-burning theater-kiln lacquer that scorched only the surface patina—leaving every load-bearing arch stone intact and hurting nobody. Furnace-Pot Uba wanted an audience, not casualties!',
                success:
                  'You recognize controlled kiln-lacquer rather than destructive fire-bombs—Uba deliberately avoided endangering students when leaving his protest.',
                failure:
                  'The phosphorus smells strongly of river-clay bellows and northwest cliff sulfur, though the exact formula eludes you.',
              },
            },
            {
              id: 'opt-s6-sense-sefu',
              label: '[Sense Motive] Read the quiet, worried glances passing between Sefu, Tunde, and Bell-Captain Ayo.',
              topicTag: 'Sense Motive',
              dc: 21,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's6_council_tension_read',
              outcomes: {
                criticalSuccess:
                  'You catch Ayo’s fingers tightening over his brass baton whenever civic funding comes up: all three leaders secretly suspect someone high inside Nantambu’s own municipal office is engineering these crises to keep Magaambya distracted!',
                success:
                  'Beneath their calm poise, you sense real unease—these four crises struck too cleanly in sequence to be simple coincidence.',
                failure:
                  'All three veterans wear practiced public composure, keeping any deeper suspicions tucked behind their polite briefing.',
              },
            },
            {
              id: 'opt-s6-deploy',
              label: 'Accept all four civic warrants and prepare to depart for Nantambu’s outer ring.',
              nextTurnId: 'turn-s6-council-2',
              outcomes: {
                success:
                  'Bell-Captain Ayo rings a clear bronze chime: "Every bridge watch knows your faces—good hunting, Conversants!"',
              },
            },
          ],
        },

        'turn-s6-council-2': {
          id: 'turn-s6-council-2',
          speakerName: 'Bell-Captain Ayo',
          speakerRole: 'Watch Coordinator · Nantambu Chime-Ringers',
          text: '"Speak with **Professor Hissara** before heading out to Cascade Falls—and remember, Nantambu measures heroes by how many lives they save, not how many graves they dig."',
          options: [
            {
              id: 'opt-s6-ask-gona',
              label: '[Society] Ask Ayo what the watch knows about Woodcarver Gona and the sun-chisel mark.',
              topicTag: 'Woodcarver Gona',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Ayo nods respectfully: "Old Gona is one of Nantambu’s finest joiners—built half the east-ring canal shutters himself. If his apprentice’s sun-chisel showed up on a hostile construct inside Magaambya, somebody paid for secret woodwork without telling the master."',
              },
            },
            {
              id: 'opt-s6-ask-order',
              label: '[Tactics] Ask Sefu which outer-ward crisis deserves your cohort’s attention first.',
              topicTag: 'Priorities',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Sefu gestures across the city map: "Handle the Forge, the Falls, and Thieves’ Swamp in whichever order fits your strengths—though tracing Lady Frog-Foot’s patron before visiting Woodcarver Gona may help you spot trouble coming."',
              },
            },
            {
              id: 'opt-s6-go-hub',
              label: 'Open the Trials of Nantambu map and choose your first commission.',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort sets out past the sunlit stone gates into Nantambu’s outer wilds.',
              },
            },
          ],
        },
      },
    },

    // ── INTERACTIVE CHAPTER 2B TRIALS HUB ────────────────────────────────────

    's6-trials-hub': {
      id: 's6-trials-hub',
      type: 'hub',
      title: 'Trials of Nantambu · Outer Ring & Wilds',
      location: 'Nantambu Outer Ring, Cliffs, Falls & Marsh',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
      restAvailability: 'full',
      restReason: 'Rest and resupply between outer-city expeditions back at Spire Dormitory.',
      narration:
        'Beyond Nantambu’s outer stone wall, four high-stakes trials test everything your cohort has learned as Level 6 Conversants: **Furnace-Pot Uba’s Cliffside Forge** to the northwest, **Cascade Falls’ Nesting Jungle Drakes** to the southeast, **Lady Frog-Foot’s Thieves’ Swamp** to the northeast, and **Woodcarver Gona’s Workshop** inside the northern ring—where the final thread to Magistrate-Mayor Asani awaits!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 4,
      segmentMinutes: 240,
      climaxNodeId: 's6-debrief',
      climaxLabel: 'Present the Manor Evidence to Sefu & Ayo',
      leads: [
        {
          id: 'lead-s6-forge',
          title: 'Commission 7 · Fiery Debt (Furnace-Pot Uba’s Cliffside Forge)',
          location: 'Northwest Cliffs · Cliffside Forge',
          category: 'Conversation',
          description:
            'Navigate the subterranean river landing and poised boulder deadfall, clear the Fireskin Minotaurs, and confront—or sponsor!—cheated pyromancer Furnace-Pot Uba.',
          targetNodeId: 's6-forge-approach',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s6-falls',
          title: 'Commission 8 · Trouble from the Skies (Cascade Falls Jungle Drakes)',
          location: 'Southeast Rapids · Cascade Falls',
          category: 'Conversation',
          description:
            'Meet Herder Ibi beside the turquoise rapids and safely relocate two protective Jungle Drakes and their clutch of three eggs.',
          targetNodeId: 's6-cascade-falls-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s6-swamp',
          title: 'Commission 9 · Finding the Marsh Queen (Thieves’ Swamp)',
          location: 'Northeast Marsh · Thieves’ Swamp',
          category: 'Optional Combat',
          description:
            'Outwit Old Thrasher, bargain with vain river dragon Vesper-Scale on Dragonfly Bridge, recover the bismuth leopard, and arrest Lady Frog-Foot alive!',
          targetNodeId: 's6-swamp-safehouse-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s6-woodcarver',
          title: 'Commission 10 · Carving Trouble (Woodcarver Gona’s Yard)',
          location: 'North Ring · Woodcarver Gona’s House',
          category: 'Investigation',
          description:
            'Trace the Storeroom Wood Construct’s sun-chisel mark to Woodcarver Gona and survive a deadly assassin’s ambush.',
          targetNodeId: 's6-woodcarver-visit',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
        aspectRatio: '18 / 24',
        startXPct: 50,
        startYPct: 42,
        ambientHint: 'Speak with Professor Hissara before heading to Cascade Falls, and complete the Forge, Falls, Swamp, and Woodcarver trials.',
        markers: [
          {
            id: 'mk-s6-hissara',
            label: 'Consult Professor Hissara',
            subtitle: 'Diplomatic Historian · Cascade Falls Tips',
            kind: 'conversation',
            xPct: 54,
            yPct: 46,
            npcName: 'Professor Hissara',
            npcRole: 'Faculty Historian · Magaambya',
            inlineDialogue: {
              greeting:
                'Professor Hissara, an immaculate bronze-scaled lizardfolk historian carrying rolled treaty scrolls, greets you with a crisp nod. "Thank you for answering my letter about dear old **Herder Ibi** out at Cascade Falls! Two Jungle Drakes built a stick nest atop the southeast river crag—and Ibi refuses to let hunters butcher them because they’re guarding three unhatched eggs!"',
              options: [
                {
                  id: 'inl-hissara-drakes',
                  label: 'Ask Professor Hissara how to relocate the Jungle Drakes and their eggs without harming them.',
                  stayOnTurn: true,
                  setsFlag: 's6_hissara_drake_tip',
                  outcomes: {
                    success:
                      'Hissara smiles brightly. "Drakes understand Draconic and deeply respect fair bargains—AND Ibi has a padded willow egg-basket plus his favorite noisy decoy goat! Also check the mother drake’s left wing; Ibi swore he saw a swamp-poacher’s barbed bolt stuck in her feathers!"',
                  },
                },
                {
                  id: 'inl-hissara-vesper',
                  label: '[Arcana/Society] Ask Professor Hissara what she knows about iridescent river dragons like Vesper-Scale.',
                  skill: 'society',
                  dc: 20,
                  stayOnTurn: true,
                  setsFlag: 's6_hissara_dragon_tip',
                  outcomes: {
                    success:
                      'Hissara chuckles warmly: "Ah, river dragons! Fiercely proud, utterly addicted to fine poetry, bright silk ribbons, and getting their names written into Magaambya’s Great Chronicle. Flatter their pedigree and you’ll cross Dragonfly Bridge with dry boots!"',
                    failure:
                      'Hissara notes simply: "Never talk down to a river dragon—they remember slights longer than crocodiles remember prey."',
                  },
                },
                {
                  id: 'inl-hissara-uba',
                  label: 'Ask Hissara about Furnace-Pot Uba’s rejected Collegium application three winters ago.',
                  stayOnTurn: true,
                  setsFlag: 's6_hissara_uba_note',
                  outcomes: {
                    success:
                      'Hissara shakes her crested head regretfully: "A dreadful blot on our admissions records. His kiln-ventilation essays belonged in Flame-Vigil’s journal, yet an impatient clerk tossed them aside. Treat him as a wronged scholar if you can."',
                  },
                },
                {
                  id: 'inl-hissara-treaties',
                  label: 'Ask how Magaambya’s earliest founders kept peace between Nantambu’s canals and the surrounding wilds.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Hissara unrolls a bronze-trimmed scroll: "By remembering Nantambu sits inside the river’s valley, not above it. Every wild neighbor you relocate in peace strengthens the Collegium’s oldest oath."',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s6-peers',
            label: 'Check In with Amara & Dario at the North Bridge',
            subtitle: 'Spire Dormitory Classmates · Outer-Ward Watch',
            kind: 'conversation',
            xPct: 42,
            yPct: 30,
            npcName: 'Amara & Dario',
            npcRole: 'Spire Dormitory Classmates · Field Scouts',
            inlineDialogue: {
              greeting:
                'Amara adjusts her polished copper sun-shield beside the northern canal arch while Dario sketches footprints along the wet masonry. "Glad we caught you before you left the outer ring!" Amara calls out. "Kess asked us to watch the north freight barges after your last briefing—and we’ve already spotted two suspicious trails!"',
              options: [
                {
                  id: 'inl-s6-peers-gona',
                  label: 'Ask Dario what strange deliveries he noticed near Woodcarver Gona’s workshop.',
                  stayOnTurn: true,
                  setsFlag: 's6_peers_gona_warning',
                  outcomes: {
                    success:
                      'Dario lowers his voice: "Two evenings ago a hooded watcher sat perched on the cedar eaves across from Gona’s yard with a massive hunting eagle! Don’t walk into Gona’s courtyard with your weapons unready!"',
                  },
                },
                {
                  id: 'inl-s6-peers-swamp',
                  label: '[Nature] Ask Amara what the marsh reed-cutters say about navigating Thieves’ Swamp safely.',
                  skill: 'nature',
                  dc: 19,
                  stayOnTurn: true,
                  setsFlag: 's6_peers_swamp_tip',
                  outcomes: {
                    success:
                      'Amara grins: "Reed-cutters swear Old Thrasher ignores anyone who mimics a two-tone brass marsh whistle—and they say Lady Frog-Foot’s watchdogs hate dry sand tossed across their mossy planks."',
                    failure:
                      'Amara advises keeping to the wider cypress beams where the boardwalk pilings stay solid.',
                  },
                },
                {
                  id: 'inl-s6-peers-forge',
                  label: 'Ask if either classmate heard gossip about Furnace-Pot Uba’s subterranean river landing.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Dario taps his boot cautiously: "Barge-polers say Uba rigged a counterweight boulder deadfall in the north cavern tunnel to keep bill-collectors out—check the ceiling timbers before charging in!"',
                  },
                },
                {
                  id: 'inl-s6-peers-promise',
                  label: 'Thank Amara and Dario for watching your backs and promise a full feast at Spire Dormitory when you return.',
                  stayOnTurn: true,
                  outcomes: {
                    success:
                      'Amara taps her shield in crisp salute: "Deal—Zahir already promised double mango tarts if you bring everyone home alive!"',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s6-forge',
            label: '7. Fiery Debt (Cliffside Forge)',
            subtitle: 'NW River-Cave · Furnace-Pot Uba',
            kind: 'hub_lead',
            xPct: 16,
            yPct: 16,
            hubLeadId: 'lead-s6-forge',
            targetNodeId: 's6-forge-approach',
          },
          {
            id: 'mk-s6-falls',
            label: '8. Trouble from the Skies (Cascade Falls)',
            subtitle: 'SE River Rapids · Nonlethal Drake Move',
            kind: 'hub_lead',
            xPct: 86,
            yPct: 76,
            hubLeadId: 'lead-s6-falls',
            targetNodeId: 's6-cascade-falls-parley',
          },
          {
            id: 'mk-s6-swamp',
            label: '9. Finding the Marsh Queen (Thieves’ Swamp)',
            subtitle: 'NE Sewer Marsh · Nonlethal Warrant',
            kind: 'hub_lead',
            xPct: 84,
            yPct: 14,
            hubLeadId: 'lead-s6-swamp',
            targetNodeId: 's6-swamp-safehouse-combat',
          },
          {
            id: 'mk-s6-woodcarver',
            label: '10. Carving Trouble (Woodcarver Gona)',
            subtitle: 'North Ring · Sun-Chisel Blueprints',
            kind: 'hub_lead',
            xPct: 62,
            yPct: 30,
            hubLeadId: 'lead-s6-woodcarver',
            targetNodeId: 's6-woodcarver-visit',
          },
          {
            id: 'mk-s6-debrief',
            label: 'Convene Emergency Council for the Flooded Manor',
            subtitle: 'Unlocks After All 4 Trials Complete',
            kind: 'climax',
            xPct: 50,
            yPct: 40,
            targetNodeId: 's6-debrief',
          },
        ],
      },
    },

    // ── COMMISSION 7: FIERY DEBT (CLIFFSIDE FORGE & FURNACE-POT UBA) ─────────

    's6-forge-approach': {
      id: 's6-forge-approach',
      type: 'exploration',
      title: 'Subterranean River Landing of the Cliffside Forge',
      location: 'Northwest Cliffs · Underground River Beachhead',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
      restAvailability: 'short_only',
      narration:
        'A turquoise subterranean stream glides beneath a mossy sandstone overhang into **Furnace-Pot Uba’s Cliffside Forge**. Red-hot embers glow through an iron portcullis up the eastern tunnel, while a precarious counterweight boulder hangs silently above the northern passage and charred contract scraps blow across the sandy landing.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Look over the boulders or read the charred kiln contract before facing the outer forge guards!',
      hotspots: [
        {
          id: 'hs-s6-deadfall',
          label: 'Study the Boulders Over the Cave Mouth',
          description: 'They are not holding themselves up. Find out what is.',
          checkAction: 'seek',
          dc: 25,
          timeMinutes: 10,
          setFlagOnSuccess: 's6_deadfall_spotted',
          outcomes: {
            success: 'A timber cradle, a rod running down behind the rock, and one flagstone inside the entrance that sits higher than the rest. You know exactly where not to step.',
            failure: 'The boulders look back at you. Whatever holds them up is out of sight from here.',
          },
        },
        {
          id: 'hs-s6-charred-contract',
          label: 'Read the Charred Kiln Contract & Rejection Letter',
          description:
            'Sift the scorched parchment fragments tossed beside the abandoned workbench.',
          skill: 'society',
          dc: 20,
          timeMinutes: 10,
          setFlagOnSuccess: 's6_uba_contract_evidence',
          outcomes: {
            success:
              'Explosive proof!! The forged "Magaambya Cancellation Order" that ruined Uba’s forge business wasn’t signed by the faculty at all—it carries a tiny emerald **serpent-knot counter-mark** in the corner! Someone intentionally provoked Uba to attack Magaambya!',
            failure:
              'You make out Uba’s bitter margin notes about a canceled 150 gp Magaambya commission, though the forged wax seal is too scorched to decode.',
          },
        },
      ],
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-forge-guards-combat',
      nextLabel: 'Advance Past the Portcullis Into the Outer Forge Chamber',
    },

    's6-forge-guards-combat': {
      id: 's6-forge-guards-combat',
      type: 'combat',
      title: 'Fireskin Minotaurs of the Cliffside Forge',
      location: 'Cliffside Forge · Central Cavern & Portcullis',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.forgeFireskinMinotaurs),
      victoryFlag: 's6_forge_guards_cleared',
      victoryNarration:
        '"Tell the alchemist I quit!" shouts the last minotaur, already running. The forge camp is yours. Mind the balanced boulders over the cave mouth on your way in: one flagstone just past the entrance sits a finger’s width too high.',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-boulder-deadfall',
    },
    's6-boulder-deadfall': SUNBOUGH_TRAP_SCENES.forgeBoulderDeadfall,
    's6-forge-fires-combat': {
      id: 's6-forge-fires-combat',
      type: 'combat',
      title: 'The Pit That Climbs Out',
      location: 'Cliffside Forge · Central Cavern & Portcullis',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.forgeStridingFires),
      victoryFlag: 's6_forge_fires_quenched',
      victoryNarration:
        'The last of the fire folds back down into the pit. You find the smoke valve on the wall and turn it before the cavern fills.',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-forge-rajata-combat',
    },
    's6-forge-rajata-combat': {
      id: 's6-forge-rajata-combat',
      type: 'combat',
      title: 'Uba’s House Cat',
      location: 'Cliffside Forge · Central Cavern & Portcullis',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.forgeRajata),
      victoryFlag: 's6_forge_rajata_gone',
      victoryNarration:
        'Rajata decides that no amount of cream is worth this and is gone, in one long streak of light. A gaunt man in scorched leather and brass goggles steps out of the study beyond with a glowing clay pot in his hand. "That was my cat," says Furnace-Pot Uba.',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-uba-parley',
    },

    's6-uba-parley': {
      id: 's6-uba-parley',
      type: 'conversation',
      title: 'Parley in the Roaring Kiln Sanctum',
      location: 'Cliffside Forge · Eastern Furnace Room',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
      restAvailability: 'short_only',
      introNarration:
        'Heat shimmers off stacked kiln timber and glowing coals as **Furnace-Pot Uba** braces behind his iron anvil, his Hellcat crouching low. His goggles reflect the firelight—behind the bluster and scorched bravado, you hear the raw exhaustion of a brilliant artisan pushed to his breaking point.',
      startTurnId: 'turn-uba-grievance',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-uba-combat',
      turns: {
        'turn-uba-grievance': {
          id: 'turn-uba-grievance',
          speakerName: 'Furnace-Pot Uba',
          speakerRole: 'Cheated Master Pyromancer',
          text: '"Three years ago your precious examiners called my kiln formulas \'crude canal tricks\'! Then last month a velvet-gloved messenger cancels my entire 150 gp Magaambya crucible order without a copper of kill-fee—leaving me facing debtors’ court! Why shouldn’t I scorch your Welcome Arch right back?!"',
          options: [
            {
              id: 'opt-uba-show-forgery',
              label: '[Evidence!] Hold up the charred cancellation order and point out the emerald serpent-knot forgery mark—Magaambya never canceled your kiln contract!',
              topicTag: 'Forged Contract',
              requiresFlag: 's6_uba_contract_evidence',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's6_uba_calmed',
              nextTurnId: 'turn-uba-resolution',
              outcomes: {
                criticalSuccess:
                  'Uba snatches the parchment with trembling gloved fingers, holds it to the forge-light, and freezes dead in his tracks! "By the roaring hearth... that’s NOT Lore-Keeper Tunde’s handwriting!! Somebody played me for a fool to distract the Collegium! Call off the cat, Ember—stand down!"',
                success:
                  'Uba’s jaw drops as he compares the serpent-knot flourish against his old ledger—his fire-pot lowers an inch as genuine doubt replaces fury!',
                failure:
                  'Uba squints suspiciously through his soot-smudged goggles, still unconvinced—you’ll need a concrete gesture of good faith to win him over!',
              },
            },
            {
              id: 'opt-uba-sense-motive',
              label: '[Sense Motive/Crafting] Look past his bluster and praise the ingenious dual-draft heat-baffle ventilation built into his cliffside kiln.',
              topicTag: 'Sense Motive',
              skill: 'crafting',
              dc: 24,
              isSecret: true,
              setsFlag: 's6_uba_calmed',
              nextTurnId: 'turn-uba-resolution',
              outcomes: {
                criticalSuccess:
                  'You spot the exact dual-draft stoneware bellows design immediately—and Uba’s eyes widen in stunned pride! "Wait... you actually READ my heat-curve?! Not one pompous examiner at Magaambya even bothered to look!"',
                success:
                  'Recognizing his genuine engineering brilliance visibly melts half his defensive armor; he motions the Hellcat to sit back on its haunches.',
                failure:
                  'Uba snorts—"Flattery won’t feed my creditors, scholar!"—yet he hasn’t thrown the fire-pot yet!',
              },
            },
            {
              id: 'opt-uba-phosphorus-mercy',
              label: '[Alchemical Proof!] Point out that his Welcome Arch message used harmless display lacquer—he protested without hurting a single student!',
              topicTag: 'Nonviolent Protest',
              requiresFlag: 's6_phosphorus_analyzed',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's6_uba_calmed',
              nextTurnId: 'turn-uba-resolution',
              outcomes: {
                criticalSuccess:
                  'Uba blinks behind his brass goggles, caught completely off-guard by your fairness: "You... actually checked the formula?! Course I didn’t want kids hurt! I just wanted somebody in gold robes to listen for five minutes!"',
                success:
                  'Hearing you acknowledge his restraint eases his defensive grip on the clay fire-pot—he lowers it to waist level to hear you out.',
                failure:
                  '"Spare me the sympathy, scholar!" Uba mutters, though Ember stops growling long enough for you to make an offer.',
              },
            },
            {
              id: 'opt-uba-society-debt',
              label: '[Society] Acknowledge Nantambu’s brutal debtors’ courts and offer Magaambya legal witness to audit whoever swindled his kiln contract.',
              topicTag: 'Civic Law',
              skill: 'society',
              dc: 28,
              setsFlag: 's6_uba_calmed',
              nextTurnId: 'turn-uba-resolution',
              outcomes: {
                criticalSuccess:
                  'Uba’s shoulders sag an inch as the legal lifeline registers: "A formal collegial audit freezes debtors’ court for ninety days... you actually know Nantambu guild law?! Talk fast—I’m listening!"',
                success:
                  'Citing Nantambu’s artisan grievance statute catches his full attention; he sets one palm calmly atop Ember’s mane.',
                failure:
                  'Uba scoffs bitterly—"Guild clerks only answer to gold!"—still hovering between parley and sparks.',
              },
            },
            {
              id: 'opt-uba-demand-surrender',
              label: 'Order Uba to drop the fire-pot immediately and answer for vandalizing Magaambya’s Welcome Arch!',
              tone: 'Stern',
              nextTurnId: 'turn-uba-fight-trigger',
              outcomes: {
                success:
                  'Uba’s face hardens like cooled slag: "Same arrogant lecture, different gold robes! Ember—BURN THEM!"',
              },
            },
          ],
        },

        'turn-uba-resolution': {
          id: 'turn-uba-resolution',
          speakerName: 'Furnace-Pot Uba',
          speakerRole: 'Master Pyromancer · Listening Closely',
          text: 'Uba sets the glowing clay fire-pot carefully onto his stone anvil and wipes soot from his brow. "All right, Conversants—say you’re right and some scaly manipulator forged that order. Still leaves me bankrupt by Sundown and locked out of Magaambya’s libraries forever. What are YOU offering?"',
          options: [
            {
              id: 'opt-uba-sponsor-admission',
              label: '[Provisional Admission Sponsorship!] Present Lore-Keeper Tunde’s signed Provisional Admission Sponsorship—invite Uba to join Magaambya as a Visiting Fire-Craft Artisan!',
              tone: 'Inspiring',
              requiresFlag: 's6_uba_archive_read',
              concludesConversation: true,
              setsFlag: 's6_uba_resolved_peacefully',
              choice: {
                id: 's6_uba_outcome',
                value: 'sponsored_admission',
                summary: 'Exposed the forged cancellation and sponsored Furnace-Pot Uba for provisional Magaambya visiting artisan standing—avoiding bloodshed completely.',
                traits: ['empathetic', 'diplomatic'],
              },
              outcomes: {
                success:
                  'Silence falls over the roaring furnace—then Furnace-Pot Uba lets out a thunderous, tear-streaked laugh and clasps your forearm with both soot-stained hands! "A visiting kiln chair... AND my name cleared?! You tell High Chronicler Sefu I’ll scrub that Welcome Arch spotless myself before sunrise—and forge your cohort custom alchemical wards for free!"',
              },
            },
            {
              id: 'opt-uba-restitution',
              label: '[Fair Restitution] Pledge full civic restitution for his cheated kiln order and swear to expose whoever forged the emerald seal!',
              tone: 'Principled',
              skill: 'diplomacy',
              dc: 28,
              concludesConversation: true,
              setsFlag: 's6_uba_resolved_peacefully',
              choice: {
                id: 's6_uba_outcome',
                value: 'fair_restitution',
                summary: 'Secured fair restitution for Furnace-Pot Uba and resolved Fiery Debt peacefully.',
                traits: ['just', 'peaceful'],
              },
              outcomes: {
                success:
                  'Uba exhales a long breath, calls his Hellcat off with a sharp whistle, and hands you the smooth emerald-sealed envelope his "client" used—promising to scrub the Welcome Arch clean at dawn!',
                failure:
                  'His pride flaring one last time—"Words don’t pay creditors!"—Uba grabs his fire-pot and hurls embers across the sanctum!',
              },
            },
            {
              id: 'opt-uba-craft-partnership',
              label: '[Crafting] Offer to co-author a kiln-baffle treatise with Uba for Magaambya’s Flame-Vigil scholars—clearing his name and commissioning his crucibles directly!',
              tone: 'Scholarly',
              skill: 'crafting',
              dc: 24,
              concludesConversation: true,
              setsFlag: 's6_uba_resolved_peacefully',
              choice: {
                id: 's6_uba_outcome',
                value: 'artisan_fellowship',
                summary: 'Co-authored a fire-craft partnership with Furnace-Pot Uba, turning a bitter standoff into a Magaambya artisan fellowship.',
                traits: ['scholarly', 'empathetic'],
              },
              outcomes: {
                criticalSuccess:
                  'Uba stares in stunned delight, then bursts into a roaring laugh! "Published under MY own kiln-mark inside the Great Library?! Ember, down—we have crucibles to cast and a forger to catch!"',
                success:
                  'Touched that fellow scholars finally treat him as a peer, Uba extinguishes his flame-pot and offers a soot-blackened hand in truce.',
                failure:
                  'Uba shakes his head bitterly—"Nice daydream, kids, but I’ve heard empty academy promises before!"—and snatches up his glowing clay pot!',
              },
            },
            {
              id: 'opt-uba-intimidation-standdown',
              label: '[Intimidation] Remind Uba his minotaur guards are down and Ayo’s watch boats are circling—drop the fire-pot now and fight his contract in daylight court!',
              tone: 'Firm',
              skill: 'intimidation',
              dc: 28,
              concludesConversation: true,
              setsFlag: 's6_uba_resolved_peacefully',
              choice: {
                id: 's6_uba_outcome',
                value: 'pressured_truce',
                summary: 'Convinced Furnace-Pot Uba to stand down peacefully and contest his forged contract in civic court.',
                traits: ['firm', 'pragmatic'],
              },
              outcomes: {
                success:
                  'Uba glances toward the silent portcullis, then back at your unflinching stance—and slowly lets his shoulders fall. "Fine. You’ve got iron nerves, Conversants. Take the forged letter and give me my day in court."',
                failure:
                  '"Then Ayo can drag me out through smoke and ash!" Uba snarls, hurling a blazing pot across the stone floor!',
              },
            },
            {
              id: 'opt-uba-arrest-force',
              label: 'Refuse any deal with an arsonist and move in to arrest Uba by force!',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'Roaring flames leap from the forge pit as Furnace-Pot Uba and his Hellcat surge forward!',
              },
            },
          ],
        },

        'turn-uba-fight-trigger': {
          id: 'turn-uba-fight-trigger',
          speakerName: 'Furnace-Pot Uba',
          speakerRole: 'Enraged Pyromancer · Combat Imminent',
          text: 'Sparks cascade across the stacked kiln timber as the Hellcat lunges off the anvil!',
          options: [
            {
              id: 'opt-uba-last-chance',
              label: '[Diplomacy DC 28] Shout one final offer—that Magaambya wants the forger who robbed him, not Uba’s blood!',
              tone: 'Urgent',
              skill: 'diplomacy',
              dc: 28,
              concludesConversation: true,
              setsFlag: 's6_uba_resolved_peacefully',
              outcomes: {
                success:
                  'Mid-throw, Uba freezes—his chest heaving as the fire-pot trembles in midair—then slowly sets it down on the anvil! "You... mean that? Fine. Call off your blades and talk!"',
                failure:
                  'Your shout is drowned out by Ember’s fiery roar as the forge erupts into combat!',
              },
            },
            {
              id: 'opt-uba-nonlethal-call',
              label: 'Call to your cohort to keep strikes nonlethal and quench his fire-pots before the kiln catches!',
              tone: 'Restrained',
              concludesConversation: true,
              outcomes: {
                success:
                  'You advance in tight formation to subdue the desperate artisan without lethal force!',
              },
            },
            {
              id: 'opt-uba-go-combat',
              label: 'Brace against the roaring heat and subdue Furnace-Pot Uba!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Flame and iron clash across the subterranean forge!',
              },
            },
          ],
        },
      },
    },

    's6-uba-peaceful-wrap': {
      id: 's6-uba-peaceful-wrap',
      type: 'conversation',
      title: 'Peace Sealed at Cliffside Forge',
      location: 'Cliffside Forge · Eastern Furnace Room',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
      restAvailability: 'short_only',
      introNarration:
        'Rather than trading fireballs in the dark, **Furnace-Pot Uba** extinguishes his blaze-pots and shakes hands with every member of your cohort—passing over two masterwork *Greater Alchemist’s Fire* flasks and the emerald-sealed forgery envelope as proof of his good faith.',
      startTurnId: 'turn-uba-wrap-1',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-trials-hub',
      turns: {
        'turn-uba-wrap-1': {
          id: 'turn-uba-wrap-1',
          speakerName: 'Furnace-Pot Uba',
          speakerRole: 'Reconciled Master Artisan',
          text: '"Wait—before you hike back to the canals, tell me honestly how you want to file my testimony with Captain Ayo and the Council. I’ll sign whichever affidavit helps you trace the emerald-wax forger fastest."',
          options: [
            {
              id: 'opt-uba-testify-chimes',
              label: 'Have Uba sign a sealed Chime-Ringer affidavit naming the broker who delivered the forged order.',
              tone: 'Civic',
              nextTurnId: 'turn-uba-wrap-2',
              outcomes: {
                success:
                  'Uba stamps his kiln-mark cleanly beside the emerald wax sample—"Captain Ayo’s wardens will know this handwriting came from inside Asani’s civic circle."',
              },
            },
            {
              id: 'opt-uba-sponsor-guild',
              label: 'Offer Magaambya sponsorship to reopen Uba’s kiln legally inside Nantambu once the plot is exposed.',
              tone: 'Kind',
              nextTurnId: 'turn-uba-wrap-2',
              outcomes: {
                success:
                  'Uba’s soot-streaked shoulders relax for the first time in months—"You mean that? Then my fire-craft stands at Magaambya’s call, Conversants."',
              },
            },
            {
              id: 'opt-uba-inspect-envelope',
              label: '[Society/Arcana] Inspect the emerald-sealed envelope together with Uba to trace its parchment and wax.',
              topicTag: 'Forgery Trail',
              skill: 'society',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's6_uba_wax_traced',
              outcomes: {
                success:
                  'Uba holds the envelope near his lantern: "Notice the gold-flecked canal vellum? Only eastern-ring magistrates buy paper milled that fine—that courier came straight from a nobleman’s desk!"',
                failure:
                  'Only the slick emerald wax stands out—matching the exact serpent-knot seal from Book 1 and Session 5.',
              },
            },
            {
              id: 'opt-uba-ask-hellcat',
              label: '[Nature/Crafting] Ask Uba how he trained Ember the Hellcat—and trade heat-warding tricks for your pack.',
              topicTag: 'Fire-Craft',
              stayOnTurn: true,
              setsFlag: 's6_uba_fire_wards',
              outcomes: {
                success:
                  'Uba grins proudly while scratching behind Ember’s blazing ears: "Fed her roasted river-crab with kiln-salt since she was a cub! Here—coat your cloak hems with this crushed clay-ash if you run into arcane fire later."',
              },
            },
          ],
        },
        'turn-uba-wrap-2': {
          id: 'turn-uba-wrap-2',
          speakerName: 'Furnace-Pot Uba',
          speakerRole: 'Reconciled Master Artisan',
          text: '"Go catch whoever forged that serpent-knot order, Conversants—and next term, come try my new kiln-fired stoneware glaze at Magaambya!"',
          options: [
            {
              id: 'opt-uba-wrap-done',
              label: 'Shake hands warmly as future Magaambya colleagues and return to Nantambu (120 XP Diplomatic Victory)!',
              tone: 'Warm',
              concludesConversation: true,
              setsFlag: 's6_forge_complete',
              outcomes: {
                success:
                  'Commission 7 (Fiery Debt) resolved peacefully with zero bloodshed—and Furnace-Pot Uba pledges his kiln to Magaambya!',
              },
            },
            {
              id: 'opt-uba-wrap-swift',
              label: 'Tuck Uba’s signed writ into your satchel and hurry straight back to Nantambu’s canals to trace the forger!',
              tone: 'Focused',
              concludesConversation: true,
              setsFlag: 's6_forge_complete',
              outcomes: {
                success:
                  'Commission 7 (Fiery Debt) resolved cleanly—your cohort returns to the Trials Hub with vital proof in hand!',
              },
            },
          ],
        },
      },
    },

    's6-uba-combat': {
      id: 's6-uba-combat',
      type: 'combat',
      title: 'Showdown with Furnace-Pot Uba',
      location: 'Cliffside Forge · Eastern Furnace Sanctum',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.forgeFurnacePotUba),
      victoryFlag: 's6_forge_complete',
      victoryNarration:
        'As the embers die down across the cavern floor, Furnace-Pot Uba slumps groaning beside his quenched anvil—and drops the scorched **emerald-sealed cancellation order** that tricked him into targeting Magaambya. Bell-Captain Ayo’s watch boat arrives to escort him safely to municipal court. (Commission 7 Complete!)',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-trials-hub',
    },

    // ── COMMISSION 8: TROUBLE FROM THE SKIES (CASCADE FALLS DRAKES) ──────────

    's6-cascade-falls-parley': {
      id: 's6-cascade-falls-parley',
      type: 'conversation',
      title: 'Herder Ibi & the Nesting Jungle Drakes',
      location: 'Southeast Wilds · Cascade Falls River Crag',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.forcedMigration.url,
      restAvailability: 'short_only',
      introNarration:
        'Mist rainbows arch above the roaring turquoise cascade where wooden grazing fences meet a mossy rock outcrop. Atop the eastern ledge, **two emerald-scaled Jungle Drakes** hiss fiercely over a woven stick nest cradling **three speckled amber eggs**—while elderly **Herder Ibi** waves frantically from behind a boulder clutching a padded willow basket and a cheerfully bleating spotted goat!\n\n"Oh thank the spirits—Professor Hissara sent Magaambya scholars instead of trophy hunters!" Ibi calls over the waterfall. "The poor mother drake has a nasty barbed poacher-bolt lodged in her left wing—she’s only snapping at my goats because she’s terrified for her clutch!"',
      startTurnId: 'turn-falls-plan',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-drakes-combat',
      turns: {
        'turn-falls-plan': {
          id: 'turn-falls-plan',
          speakerName: 'Herder Ibi',
          speakerRole: 'Compassionate Goat-Herder · Cascade Falls',
          text: '"There’s a gorgeous quiet cypress cliff half a mile upriver with fat wild river-fish and zero livestock! If we calm the mother drake, tend that wing-bolt, and gently move her three eggs in my padded willow basket—or lure them with my noisy decoy goat—nobody has to die today!"',
          options: [
            {
              id: 'opt-falls-heal-wing',
              label: '[Medicine/Nature] Approach slowly with empty palms, speak softly, and remove the barbed poacher-bolt from the mother drake’s wing!',
              topicTag: 'Treat Wing',
              skill: 'medicine',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's6_drake_wing_healed',
              outcomes: {
                criticalSuccess:
                  'Steady as a master chirurgeon! You flick the rusted barb cleanly free and daub soothing river-mint salve over the tear—the mother drake lets out a stunned, grateful purr and drops her defensive crest completely!',
                success:
                  'After one warning snap, the mother drake realizes you’re easing her pain and holds perfectly still while you pull the bolt loose!',
                failure:
                  'She hisses sharply and beats her wings, kicking up spray—still wary, though she watches your every move closely.',
              },
            },
            {
              id: 'opt-falls-sense-nest',
              label: '[Sense Motive/Nature] Study the drakes’ defensive posture to see why they nested so close to Nantambu’s pasture.',
              topicTag: 'Drake Behavior',
              skill: 'nature',
              dc: 20,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's6_drake_motive_read',
              outcomes: {
                criticalSuccess:
                  'Clear as river-glass: both drakes fled swamp-poachers downriver and are terrified of losing their three eggs—they don’t want Ibi’s goats at all, only high rock and calm water!',
                success:
                  'You recognize protective nesting stress rather than predatory malice; steady movements and a food offering will reassure them fast.',
                failure:
                  'Over the roaring waterfall, both drakes simply look coiled, wary, and fiercely protective of the cliff rim.',
              },
            },
            {
              id: 'opt-falls-draconic-bargain',
              label: '[Draconic/Diplomacy] Speak plainly to the Jungle Drakes—offer a fresh salmon feast and guide them upriver to the peaceful cypress crag!',
              tone: 'Respectful',
              skill: 'diplomacy',
              dc: 21,
              nextTurnId: 'turn-falls-move',
              setsFlag: 's6_drakes_willing',
              outcomes: {
                criticalSuccess:
                  'The male drake tilts his horned head, rumbles a resonant Draconic reply—"Safe cliff? Fat fish? No poachers? Deal!"—and gently nudges his mate toward Ibi’s padded willow egg-basket!',
                success:
                  'Slowly lowering their venomous tails, both drakes snort in cautious agreement as you gesture upriver toward the quieter cliff!',
                failure:
                  'Suspicious of bipeds near their nest, both drakes flare their emerald frills menacingly—only a clever distraction or healed trust can avoid a fight now!',
              },
            },
            {
              id: 'opt-falls-goat-decoy',
              label: '[Nature/Survival] Team up with Herder Ibi’s noisy decoy goat to lure the drakes playfully upriver while gently cradling their three eggs in the willow basket!',
              tone: 'Clever',
              skill: 'nature',
              dc: 20,
              nextTurnId: 'turn-falls-move',
              setsFlag: 's6_drakes_willing',
              outcomes: {
                success:
                  'Ibi’s plucky goat prances along the mossy bank ringing its brass bell as the curious drakes glide overhead—never losing sight of your padded egg-basket carried carefully to the new cypress nest!',
                failure:
                  'The mother drake spots the egg-basket moving and swoops down with a furious shriek!',
              },
            },
            {
              id: 'opt-falls-performance-lull',
              label: '[Performance] Play a low, rhythmic river-reed cadence matching the waterfall mist to soothe both drakes as you lift the willow basket upriver!',
              tone: 'Soothing',
              skill: 'performance',
              dc: 21,
              nextTurnId: 'turn-falls-move',
              setsFlag: 's6_drakes_willing',
              outcomes: {
                criticalSuccess:
                  'Entranced by the gentle harmonic cadence, both drakes tuck their claws and glide effortlessly beside your boots all the way to the cypress canyon!',
                success:
                  'The steady rhythm calms their startled hissing enough for your cohort to carry the padded clutch safely upstream.',
                failure:
                  'A sudden gust breaks your melody, and the male drake flares his wings across the crag!',
              },
            },
            {
              id: 'opt-falls-drive-off',
              label: 'Drive the territorial Jungle Drakes off Herder Ibi’s pasture by force!',
              tone: 'Direct',
              nextTurnId: 'turn-falls-fight-go',
              outcomes: {
                success:
                  'Spreading wide emerald wings over the waterfall spray, both Jungle Drakes dive straight across the rapids!',
              },
            },
          ],
        },

        'turn-falls-move': {
          id: 'turn-falls-move',
          speakerName: 'Cascade Falls · Upriver Cypress Ledge',
          speakerRole: 'Relocation Moment of Truth',
          text: 'With the padded willow basket balanced carefully between your hands, the turquoise waterfall thunder fades behind you as the wide, fish-rich upriver cypress cliff comes into view.',
          options: [
            {
              id: 'opt-falls-complete-relocation',
              label: 'Nestle all three speckled amber eggs gently into the warm moss and step back for the mother drake!',
              requiresFlag: 's6_drakes_willing',
              concludesConversation: true,
              setsFlag: 's6_drakes_relocated',
              choice: {
                id: 's6_falls_outcome',
                value: 'nonlethal_relocation',
                summary: 'Healed and diplomatically relocated the nesting Jungle Drakes and their three eggs to a quiet upriver cypress crag.',
                traits: ['compassionate', 'peaceful'],
              },
              outcomes: {
                success:
                  'Both Jungle Drakes alight softly beside their unharmed eggs, let out a joyful dual trill over the sparkling river, and drop a gleaming storm-polished river opal at your boots! Herder Ibi cheers with tears of joy!',
              },
            },
            {
              id: 'opt-falls-leave-salmon',
              label: '[Survival] Line the mossy hollow with fresh river-trout before placing the three speckled eggs so the pair claims the cliff immediately!',
              tone: 'Nurturing',
              requiresFlag: 's6_drakes_willing',
              concludesConversation: true,
              setsFlag: 's6_drakes_relocated',
              choice: {
                id: 's6_falls_outcome',
                value: 'feast_relocation',
                summary: 'Stocked the upriver cypress hollow with fresh river-fish and peacefully settled the Jungle Drakes and their clutch.',
                traits: ['compassionate', 'clever'],
              },
              outcomes: {
                success:
                  'The male drake snaps up a silver trout in delighted approval while his mate curls warmly around the three amber eggs—dropping a storm-polished river opal at your feet as a draconic thank-you!',
              },
            },
            {
              id: 'opt-falls-hissara-truce',
              label: '[Professor Hissara’s Tip!] Ring Ibi’s brass boundary chime as you set the eggs down to teach the drakes the safe grazing line!',
              tone: 'Scholarly',
              requiresFlag: 's6_hissara_drake_tip',
              concludesConversation: true,
              setsFlag: 's6_drakes_relocated',
              choice: {
                id: 's6_falls_outcome',
                value: 'treaty_relocation',
                summary: 'Used Professor Hissara’s treaty advice and brass boundary chimes to establish a lasting peaceful border with the Cascade Falls Jungle Drakes.',
                traits: ['scholarly', 'peaceful'],
              },
              outcomes: {
                success:
                  'Both clever drakes tilt their heads at the clear bronze chime, trill back in matching pitch, and settle contentedly atop their new moss nest—gifting you a gleaming river opal!',
              },
            },
            {
              id: 'opt-falls-fight-fallback',
              label: 'Shield the egg-basket and brace as the startled Jungle Drakes dive toward you!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Emerald wings blot out the waterfall mist as combat erupts along the rocky rapids!',
              },
            },
          ],
        },

        'turn-falls-fight-go': {
          id: 'turn-falls-fight-go',
          speakerName: 'Cascade Falls Rapids',
          speakerRole: 'Territorial Jungle Drakes',
          text: 'Acidic spittle sizzles across the mossy boulders as both drakes strike!',
          options: [
            {
              id: 'opt-falls-combat-nonlethal',
              label: 'Use flat-of-blade nonlethal strikes to drive the pair upriver without harming their nest!',
              tone: 'Restrained',
              concludesConversation: true,
              outcomes: {
                success:
                  'You spread out along the wooden grazing bridge, aiming to scatter the drakes safely upriver!',
              },
            },
            {
              id: 'opt-falls-combat-start',
              label: 'Stand your ground along the wooden grazing bridge and meet their dive head-on!',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'Steel flashes through the waterfall spray as the Jungle Drakes swoop low!',
              },
            },
          ],
        },
      },
    },

    's6-drakes-peaceful-wrap': {
      id: 's6-drakes-peaceful-wrap',
      type: 'conversation',
      title: 'Peace Restored at Cascade Falls',
      location: 'Cascade Falls · Herder Ibi’s Pasture',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.forcedMigration.url,
      restAvailability: 'short_only',
      introNarration:
        'Back beside the grazing fences, **Herder Ibi** presses warm spiced goat-cheese flatbread and the drakes’ gifted **River Opal (100 gp)** into your hands. "Wait till Professor Hissara hears how gently Magaambya Conversants handled this—not one feather harmed!"',
      startTurnId: 'turn-falls-wrap-1',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-trials-hub',
      turns: {
        'turn-falls-wrap-1': {
          id: 'turn-falls-wrap-1',
          speakerName: 'Herder Ibi',
          speakerRole: 'Grateful Goat-Herder',
          text: '"Before you head back down the canal road—should I send word to Professor Hissara’s Emerald Boughs naturalists to map the drakes’ new upriver canyon, or keep the ridge quiet so trophy-hunters never bother their nest?"',
          options: [
            {
              id: 'opt-falls-sanctuary-note',
              label: 'Register the upriver ridge with Magaambya’s Emerald Boughs as a protected nesting sanctuary.',
              tone: 'Scholarly',
              nextTurnId: 'turn-falls-wrap-2',
              outcomes: {
                success:
                  'Ibi grins and scribbles the watershed landmarks onto your field parchment—"Professor Hissara will sing your praises all term!"',
              },
            },
            {
              id: 'opt-falls-quiet-ridge',
              label: 'Keep the exact canyon unmarked and leave only grazing boundary chimes along the waterfall.',
              tone: 'Practical',
              nextTurnId: 'turn-falls-wrap-2',
              outcomes: {
                success:
                  'Ibi nods with deep approval—"Wise call. Brass boundary chimes keep both goats and drakes happily on their own sides of the rapids."',
              },
            },
            {
              id: 'opt-falls-ask-poacher-bolt',
              label: '[Investigate] Inspect the barbed poacher-bolt that wounded the mother drake—where did it come from?',
              topicTag: 'Marsh Clue',
              stayOnTurn: true,
              setsFlag: 's6_poacher_bolt_checked',
              outcomes: {
                success:
                  'You turn the waxed fletching in the sunlight: greenish marsh-reed resin and barbed frog-bone points—the exact handiwork of Thieves’ Swamp smugglers trying to drive wild beasts onto Nantambu’s outskirts!',
              },
            },
            {
              id: 'opt-falls-teach-chime',
              label: '[Performance/Nature] Teach Herder Ibi a simple two-note whistle that signals peaceful grazing hours to the drakes.',
              tone: 'Warm',
              nextTurnId: 'turn-falls-wrap-2',
              outcomes: {
                success:
                  'Ibi practices the clear double-whistle until his spotted goat dances in a circle—"Hah! Best herd-song in fifty years, scholars!"',
              },
            },
          ],
        },
        'turn-falls-wrap-2': {
          id: 'turn-falls-wrap-2',
          speakerName: 'Herder Ibi',
          speakerRole: 'Grateful Goat-Herder',
          text: '"My flock is safe, the eggs will hatch in peace upriver, and Nantambu’s wild sky stays whole. Safe travels back to the canals, friends!"',
          options: [
            {
              id: 'opt-falls-wrap-done',
              label: 'Share a warm slice of spiced flatbread with Ibi and return to Nantambu (80 XP Ecological Honors)!',
              tone: 'Warm',
              concludesConversation: true,
              setsFlag: 's6_falls_complete',
              outcomes: {
                success:
                  'Commission 8 (Trouble from the Skies) completed peacefully with Herder Ibi’s blessing!',
              },
            },
            {
              id: 'opt-falls-wrap-report',
              label: 'Tuck the River Opal safely away and head straight back to report to Professor Hissara!',
              tone: 'Focused',
              concludesConversation: true,
              setsFlag: 's6_falls_complete',
              outcomes: {
                success:
                  'Commission 8 (Trouble from the Skies) completed peacefully—your cohort returns to the Trials Hub!',
              },
            },
          ],
        },
      },
    },

    's6-drakes-combat': {
      id: 's6-drakes-combat',
      type: 'combat',
      title: 'Forced Migration at Cascade Falls',
      location: 'Cascade Falls · River Rapids & Drake Nest',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.cascadeJungleDrakes),
      victoryFlag: 's6_falls_complete',
      victoryNarration:
        'Driven off Herder Ibi’s pastures, the bruised drakes flap reluctantly upriver while Ibi carefully transports their unharmed eggs in his willow basket so they’ll settle far from Nantambu’s grazing trails. (Commission 8 Complete!)',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-trials-hub',
    },

    // ── COMMISSION 9: FINDING THE MARSH QUEEN (THIEVES' SWAMP) ───────────────

    's6-swamp-safehouse-combat': {
      id: 's6-swamp-safehouse-combat',
      type: 'combat',
      title: 'The Lookouts’ Hut',
      location: 'Northeast Marsh · Old Thrasher’s Lagoon',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.swampSafehouse),
      victoryFlag: 's6_swamp_lookouts_beaten',
      victoryNarration:
        'The last lookout drops their weapon when they see they are alone. The strongbox is not even locked, and from the hut’s back porch you can see the whole boardwalk.',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-swamp-entry',
    },

    's6-swamp-entry': {
      id: 's6-swamp-entry',
      type: 'exploration',
      title: 'The Reed Boardwalks of Thieves’ Swamp',
      location: 'Northeast Marsh · Old Thrasher’s Lagoon',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
      restAvailability: 'short_only',
      narration:
        'Rotting timber boardwalks wind between cypress hummocks and murky emerald channels outside Nantambu’s northeast sewer outflow. Beneath the first sagging footbridge glides a colossal scarred swamp lizard—**Old Thrasher**, Lady Frog-Foot’s prized lagoon guardian! Across the central mudflat rises **Dragonfly Bridge**, where a shimmering bronze-green river dragon coils lazily atop a dry mossy plinth.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Sound a two-tone brass swamp whistle to pacify Old Thrasher—or scout the boardwalk before crossing!',
      hotspots: [
        {
          id: 'hs-s6-brass-whistle',
          label: 'Mimic the Marsh Queen’s Two-Tone Brass Whistle',
          description:
            'Sound a calm, rhythmic two-tone signal across the reeds (or use Bell-Captain Ayo’s dossier tip!) to convince Old Thrasher you’re authorized marsh runners.',
          skill: 'nature',
          dc: 21,
          timeMinutes: 5,
          setFlagOnSuccess: 's6_thrasher_whistled',
          outcomes: {
            criticalSuccess:
              'Spot-on cadence! Old Thrasher blinks lazily, rolls onto his sunlit mudbank for a nap, and lets your entire cohort stride right across the boardwalk toward Dragonfly Bridge without a scratch! (Full 80 XP Bypass!)',
            success:
              'Recognizing the familiar feeding-whistle cadence, the huge swamp reptile sinks peacefully back into the reeds, leaving the boardwalk wide open!',
            failure:
              'A flat screech ripples across the lagoon—and Old Thrasher lunges straight onto the timber planks snapping his colossal jaws!',
          },
        },
        {
          id: 'hs-s6-swamp-lookouts',
          label: 'Check the Reed Stilts for Snare Wires & Poison Caltrops',
          description:
            'Scan the damp planks leading toward Dragonfly Bridge.',
          checkAction: 'seek',
          dc: 20,
          timeMinutes: 5,
          setFlagOnSuccess: 's6_swamp_traps_spotted',
          outcomes: {
            success:
              'You step neatly around two reed-hidden alarm bells tied to floating gourds, preserving surprise as you approach Dragonfly Bridge!',
            failure:
              'The slick moss slows your footing across the outer planks.',
          },
        },
      ],
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-thrasher-combat',
      nextLabel: 'Battle Past Old Thrasher Along the Swamp Boardwalk',
    },
    's6-thrasher-combat': {
      id: 's6-thrasher-combat',
      type: 'combat',
      title: 'Old Thrasher of the Swamp Lagoon',
      location: 'Thieves’ Swamp · West Boardwalk Lagoon',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.swampOldThrasher),
      victoryFlag: 's6_thrasher_cleared',
      victoryNarration:
        'Splashing back into the deep reeds, Old Thrasher yields the boardwalk—leading your cohort directly up to the carved timber span of **Dragonfly Bridge**!',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-swamp-lieutenants-combat',
    },
    's6-swamp-lieutenants-combat': {
      id: 's6-swamp-lieutenants-combat',
      type: 'combat',
      title: 'The High Hut',
      location: 'Thieves’ Swamp · West Boardwalk Lagoon',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.swampLieutenants),
      victoryFlag: 's6_swamp_lieutenants_beaten',
      victoryNarration:
        'Kolb the Smiler explains, at length, that he was really on your side the whole time. The strongbox key is in his boot. From the porch you can see the last bridge, and something glittering on its ropes.',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-dragonfly-bridge-parley',
    },

    's6-dragonfly-bridge-parley': {
      id: 's6-dragonfly-bridge-parley',
      type: 'conversation',
      title: 'Vesper-Scale on Dragonfly Bridge',
      location: 'Thieves’ Swamp · Central Dragonfly Bridge',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
      restAvailability: 'short_only',
      introNarration:
        'Perched dramatically atop the mossy arch of **Dragonfly Bridge**—flanked by two nervous amphibious swamp-guards—reclines **Vesper-Scale**, an iridescent river dragon wearing three stolen silk ribbons braided around her horns! She fans her glittering wings and inspects her reflection in a pocket mirror.\n\n*"Halt, dry-booted scholars!"* Vesper-Scale purrs imperiously. *"Lady Frog-Foot pays me twenty gleaming baubles a week to keep noisy watch-dogs off her octagonal hall. Unless you’ve brought a poem worthy of my scales—or a much juicier piece of Nantambu gossip—prepare to swim!"*',
      startTurnId: 'turn-vesper-flatter',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-swamp-court-combat',
      turns: {
        'turn-vesper-flatter': {
          id: 'turn-vesper-flatter',
          speakerName: 'Vesper-Scale',
          speakerRole: 'Vain Iridescent River Dragon · Dragonfly Bridge',
          text: '"Well? Speak up! Did you compose an ode to the Empress of Dragonfly Bridge, or are you terribly dull?"',
          options: [
            {
              id: 'opt-vesper-folklore-ode',
              label: '[Performance/Tall Tails] Deliver a dazzling spontaneous Folklorist ballad celebrating Vesper-Scale as the Radiant Sovereign of the Sunlit Canals!',
              tone: 'Storyteller',
              skill: 'performance',
              dc: 21,
              nextTurnId: 'turn-vesper-verdict',
              setsFlag: 's6_vesper_charmed',
              outcomes: {
                criticalSuccess:
                  'Vesper-Scale practically glows with vanity, clapping her clawed forepaws together! "OH!! MAGNIFICENT METER!! Did you hear that stanza, boys?! ‘Jewel of the Monsoon Wind’!! Step aside immediately—these delightful bards may march right into Frog-Foot’s hall!"',
                success:
                  'Preoccupied admiring your poetic praise, Vesper-Scale waves both swamp-guards casually back off the bridge!',
                failure:
                  'Vesper-Scale wrinkles her snout—"Rhyming ‘scale’ with ‘pail’?! Unforgivable!"—and coils to strike!',
              },
            },
            {
              id: 'opt-vesper-diplomacy',
              label: '[Diplomacy] Warn Vesper-Scale that Lady Frog-Foot’s serpentfolk employers are about to cut ties—and promise Magaambya won’t confiscate her silk ribbons if she steps aside!',
              tone: 'Clever',
              skill: 'diplomacy',
              dc: 22,
              nextTurnId: 'turn-vesper-verdict',
              setsFlag: 's6_vesper_charmed',
              outcomes: {
                success:
                  'Vesper-Scale narrows her amber eyes shrewdly—"Hmph. Those scaly messengers DID smell awful, and my silk ribbons ARE irreplaceable. Fine—handle Frog-Foot yourselves; I’m taking an early nap!"',
                failure:
                  '"Nice bluff, Magaambya! My contract says bite first and ask questions later!"',
              },
            },
            {
              id: 'opt-vesper-sense-motive',
              label: '[Sense Motive] Study Vesper-Scale’s mirror-preening and side-glances to gauge her real loyalty to Lady Frog-Foot.',
              topicTag: 'Sense Motive',
              dc: 20,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's6_vesper_vanity_read',
              outcomes: {
                criticalSuccess:
                  'Zero real loyalty! She is bored stiff out in the damp reeds, resents Frog-Foot’s stingy trinkets, and melts instantly at flattery about her noble draconic pedigree or Magaambya chronicling!',
                success:
                  'She clearly treats guard duty as a tedious side-gig—appeal to her vanity or self-interest and she’ll gladly step aside.',
                failure:
                  'She keeps her amber eyes fixed on her pocket mirror, making her intentions hard to pin down.',
              },
            },
            {
              id: 'opt-vesper-arcana-lineage',
              label: '[Arcana] Praise the rare bronze-iridescent resonance of her river-dragon scales and offer to record her lineage in Magaambya’s Great Chronicle!',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 21,
              nextTurnId: 'turn-vesper-verdict',
              setsFlag: 's6_vesper_charmed',
              outcomes: {
                criticalSuccess:
                  'Vesper-Scale gasps in pure delight and fans both shimmering wings for your inspection! "In the GREAT CHRONICLE?! Spell Vesper-Scale with a hyphen, darlings—go right on across my bridge!"',
                success:
                  'Flattered to be treated as an arcane marvel rather than a marsh sentry, Vesper-Scale curls lazily aside to let you pass.',
                failure:
                  '"Hmph! You’re mixing up river-drakes with imperial dragons—insulting!" Vesper-Scale snaps her jaws!',
              },
            },
            {
              id: 'opt-vesper-deception-tribute',
              label: '[Deception] Claim rival silk-brokers at the Golden Crane are paying double Frog-Foot’s ribbons for a real dragon’s blessing—right now!',
              tone: 'Sly',
              skill: 'deception',
              dc: 22,
              nextTurnId: 'turn-vesper-verdict',
              setsFlag: 's6_vesper_charmed',
              outcomes: {
                success:
                  'Vesper-Scale’s pupils dilate with greed—"DOUBLE silk?! Boys, watch the mud, I’ve got a far better appointment in Nantambu!" She leaps skyward, leaving the bewildered swamp-guards scrambling back!',
                failure:
                  'Vesper-Scale narrows her slits skeptically: "Nice try, scholars—nobody pays double at the Crane without a golden writ!"',
              },
            },
            {
              id: 'opt-vesper-charge',
              label: 'Refuse to humor a crime syndicate’s dragon and charge across Dragonfly Bridge!',
              tone: 'Bold',
              nextTurnId: 'turn-vesper-verdict',
              outcomes: {
                success:
                  'With an indignant hiss, Vesper-Scale spreads her glittering wings and signals her swamp-guards!',
              },
            },
          ],
        },

        'turn-vesper-verdict': {
          id: 'turn-vesper-verdict',
          speakerName: 'Dragonfly Bridge',
          speakerRole: 'Gateway to the Octagonal Hall',
          text: 'Beyond Dragonfly Bridge stands Lady Frog-Foot’s stilt-built octagonal throne hall—where the iridescent **bismuth leopard** glints atop a mahogany trophy table!',
          options: [
            {
              id: 'opt-vesper-ask-hall',
              label: '[Diplomacy] Ask Vesper-Scale how many guards and traps wait inside Frog-Foot’s octagonal hall.',
              topicTag: 'Hall Intel',
              requiresFlag: 's6_vesper_charmed',
              stayOnTurn: true,
              setsFlag: 's6_hall_scouted',
              outcomes: {
                success:
                  'Vesper-Scale buffs a claw casually: "Just Frog-Foot and two jumpy marsh-enforcers by the western trophy table. Keep your blades flat—she surrenders faster once her footwork is boxed in."',
              },
            },
            {
              id: 'opt-vesper-stealth-cross',
              label: '[Stealth] Slip quietly along the cypress shadows toward the octagonal hall’s side ramp.',
              tone: 'Cautious',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort glides silently over the damp planks toward the Marsh Queen’s throne hall!',
              },
            },
            {
              id: 'opt-vesper-advance',
              label: 'Cross Dragonfly Bridge openly with your Chime-Ringer warrant raised!',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort strides toward the heart of Thieves’ Swamp!',
              },
            },
          ],
        },
      },
    },

    's6-swamp-court-combat': {
      id: 's6-swamp-court-combat',
      type: 'combat',
      title: 'Marsh Court of Dragonfly Bridge',
      location: 'Thieves’ Swamp · Dragonfly Bridge',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.swampBridgeCourt),
      victoryFlag: 's6_bridge_cleared',
      victoryNarration:
        'Vesper-Scale flaps indignantly onto a distant cypress bough muttering about her ruined ribbons, leaving the timber approach to the **Octagonal Throne Hall** wide open!',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-frog-foot-confrontation',
    },

    's6-frog-foot-confrontation': {
      id: 's6-frog-foot-confrontation',
      type: 'combat',
      title: 'Nonlethal Arrest of Lady Frog-Foot (The Marsh Queen)',
      location: 'Thieves’ Swamp · Octagonal Stilt Hall',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.swampMarshQueen),
      victoryFlag: 's6_frog_foot_subdued',
      victoryNarration:
        'With Grub the Jinxer face down in the reeds and the stolen **bismuth leopard** secured safely off her trophy table, **Lady Frog-Foot** drops to one knee panting heavily—her violet cloak splashed with marsh mud, yet her golden eyes blazing with fierce defiance as your cohort lowers nonlethal restraints.',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-kriki-interrogation',
    },

    's6-kriki-interrogation': {
      id: 's6-kriki-interrogation',
      type: 'conversation',
      title: 'The Marsh Queen’s Confession (Mercy for Kriki)',
      location: 'Thieves’ Swamp · Octagonal Stilt Hall',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
      restAvailability: 'short_only',
      introNarration:
        'Sitting upright against a cypress pillar with her blade kicked clear, **Lady Frog-Foot** glares up at your cohort. "Go on then, Magaambya heroes—drag me to Nantambu’s galleys. I’ve got nothing to say to gilded academy brats."',
      startTurnId: 'turn-kriki-name',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-trials-hub',
      turns: {
        'turn-kriki-name': {
          id: 'turn-kriki-name',
          speakerName: 'Lady Frog-Foot',
          speakerRole: 'Subdued Marsh Queen',
          text: '"You got your shiny leopard statue back and you kept your Chime-Ringer promise not to gut me. What else do you want?"',
          options: [
            {
              id: 'opt-kriki-true-name',
              label: '[True Name Mercy!] Kneel beside her, address her quietly as "Kriki," and explain that her emerald-sealed patron used her gang as expendable pawns—offer clemency for her honest testimony!',
              tone: 'Compassionate',
              requiresFlag: 's6_kriki_dossier_read',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's6_kriki_redeemed',
              nextTurnId: 'turn-kriki-bombshell',
              choice: {
                id: 's6_kriki_outcome',
                value: 'mercy_redemption',
                summary: 'Addressed Lady Frog-Foot by her true name, Kriki, and won her full willing testimony exposing the impostor Magistrate-Mayor.',
                traits: ['merciful', 'diplomatic'],
              },
              outcomes: {
                criticalSuccess:
                  'For the first time in years, the Marsh Queen’s stony mask shatters completely! "Nobody’s called me Kriki since the great flood..." She exhales a shaky laugh. "Fine. You kept me breathing and treated me like a person—so I’m going to save your whole city from a monster!"',
                success:
                  'Startled by the gentle mention of her childhood name, Kriki lowers her shoulders and nods slowly: "Fair trade, Conversants. Lean in close—you’re not going to believe who hired my crew!"',
                failure:
                  'She scoffs softly—"Clever watch homework"—yet your genuine restraint still convinces her to talk.',
              },
            },
            {
              id: 'opt-kriki-sense-motive',
              label: '[Sense Motive] Look past her defiant glare—is she protecting her patron out of loyalty, or terrified of what the snakes will do next?',
              topicTag: 'Sense Motive',
              dc: 21,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's6_kriki_fear_read',
              outcomes: {
                criticalSuccess:
                  'Unmistakable! She has zero love for the emerald-sealed patron—her fingers tremble slightly whenever the eastern ring is mentioned because she realized days ago the serpents plan to silence her whole crew!',
                success:
                  'Beneath the bravado, she is relieved to be in Chime-Ringer custody rather than waiting for her patron’s assassins.',
                failure:
                  'Years of running a swamp syndicate have taught her how to keep her pulse steady behind those golden eyes.',
              },
            },
            {
              id: 'opt-kriki-society-clemency',
              label: '[Society/Law] Cite Nantambu’s Chime-Ringer Witness Charter—testifying against foreign infiltrators commutes prison time into supervised civic work!',
              tone: 'Lawful',
              skill: 'society',
              dc: 24,
              setsFlag: 's6_kriki_redeemed',
              nextTurnId: 'turn-kriki-bombshell',
              choice: {
                id: 's6_kriki_outcome',
                value: 'civic_witness_charter',
                summary: 'Invoked Nantambu’s Witness Charter to win Kriki’s sworn testimony and commute her sentence into civic restitution.',
                traits: ['lawful', 'merciful'],
              },
              outcomes: {
                criticalSuccess:
                  'Her brows arch in genuine respect: "A scholarly crew that actually knows Nantambu’s municipal charters? Put Ayo’s wax seal on that promise, and I’ll hand you the biggest snake in the city!"',
                success:
                  'Recognizing a solid legal lifeline when she hears one, she tilts her head and agrees to testify in full.',
                failure:
                  '"Magistrates bend charters whenever it suits them," she mutters—yet agrees to name her buyer anyway so she doesn’t swing alone.',
              },
            },
            {
              id: 'opt-kriki-deal',
              label: '[Diplomacy] Lay out every clue linking her syndicate to the emerald serpent seal—testify against the real mastermind or take the entire fall alone!',
              tone: 'Principled',
              skill: 'diplomacy',
              dc: 24,
              nextTurnId: 'turn-kriki-bombshell',
              choice: {
                id: 's6_kriki_outcome',
                value: 'plea_bargain',
                summary: 'Secured a formal testimony deal from Lady Frog-Foot exposing the serpentfolk impostor.',
                traits: ['lawful', 'shrewd'],
              },
              outcomes: {
                success:
                  'Lady Frog-Foot lets out a sharp croaking laugh: "Smart kids. I’m no martyr for cold-blooded snakes—take out a quill!"',
                failure:
                  'She spits into the reeds, muttering—"Fine, if I’m going down, that slimy hypocrite in the east ring is coming right down with me!"',
              },
            },
            {
              id: 'opt-kriki-intimidation',
              label: '[Intimidation] Hold up the stolen bismuth leopard and emerald wax seals—her patron already left her to rot, so start naming names!',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 24,
              nextTurnId: 'turn-kriki-bombshell',
              choice: {
                id: 's6_kriki_outcome',
                value: 'coerced_confession',
                summary: 'Pressured Lady Frog-Foot into exposing the emerald-sealed impostor in Nantambu’s east ring.',
                traits: ['stern', 'direct'],
              },
              outcomes: {
                success:
                  'Her eyes flash with cold anger—not at you, but at the patron who hung her out to dry: "You want the head of the snake? Good—I hope you bite it clean off!"',
                failure:
                  'She snorts defiantly—"Don’t bark at me, scholar!"—before relenting with a bitter sneer to spill her patron’s secret.',
              },
            },
          ],
        },

        'turn-kriki-bombshell': {
          id: 'turn-kriki-bombshell',
          speakerName: 'Kriki (Formerly Lady Frog-Foot)',
          speakerRole: 'Star Witness · Swamp Syndicate',
          text: 'Kriki lowers her voice until it barely rises above the marsh frogs: **"Every single job—stealing Mada’s griffons, buying acid carboys, forging Uba’s cancellation, even fencing that bismuth leopard—was paid for by a tall, silver-tongued man walking right out of MAGISTRATE-MAYOR ASANI’S MANOR! Only last week I caught him shedding a scaly forked tongue behind his parlor curtains—and his henchmen have been intentionally flooding the ground floor of Asani’s estate! If you want the master key to his side garden, check with Woodcarver Gona before their hired killer silences him!"**',
          options: [
            {
              id: 'opt-kriki-ask-manor-guards',
              label: '[Investigate] Press Kriki for every guard, monster, or trap she saw inside Asani’s Flooded Manor!',
              topicTag: 'Manor Intel',
              stayOnTurn: true,
              setsFlag: 's6_kriki_manor_intel',
              outcomes: {
                success:
                  'Kriki ticks details off on webbed fingers: "Disguised guards in feathered hats by the front reflecting pool, giant swamp-beasts swimming inside the flooded ballroom, and strange music coming from the east wing—plus his fake ‘Mayor’ never lets anyone past the dry northern stairs!"',
              },
            },
            {
              id: 'opt-kriki-ask-bismuth',
              label: '[Investigate] Ask how Jeweler Toku’s bismuth leopard ended up on her table—and whether Kaelen worked for the snakes.',
              topicTag: 'Bismuth Leopard',
              stayOnTurn: true,
              setsFlag: 's6_kriki_leopard_intel',
              outcomes: {
                success:
                  'Kriki shakes her head: "No, Kaelen was just a desperate gambler offloading his brother’s keepsake. The impostor Mayor asked me to buy up shimmering magic curios across Nantambu—he’s obsessed with some glowing relic back on Magaambya Island."',
              },
            },
            {
              id: 'opt-kriki-promise-crew',
              label: '[Merciful] Promise Bell-Captain Ayo will extend fair nonlethal parole to her surrendered marsh-runners too—and decide Kriki’s future in Nantambu.',
              tone: 'Compassionate',
              nextTurnId: 'turn-kriki-future',
              outcomes: {
                success:
                  'Kriki blinks in genuine disbelief—"You’d vouch for my kids too? Not just me? Alright, scholars—tell me straight what happens to Kriki once that fake Mayor falls."',
              },
            },
            {
              id: 'opt-kriki-complete',
              label: 'Secure the bismuth leopard, record Kriki’s sworn testimony, and settle the terms of her civic custody.',
              tone: 'Focused',
              nextTurnId: 'turn-kriki-future',
              outcomes: {
                success:
                  'Kriki tilts her head with cool curiosity: "Before we walk out of my swamp to Ayo’s watch boat—what future are you actually offering the Marsh Queen?"',
              },
            },
          ],
        },

        'turn-kriki-future': {
          id: 'turn-kriki-future',
          speakerName: 'Kriki (Formerly Lady Frog-Foot)',
          speakerRole: 'Star Witness · Crossroads of Redemption',
          text: 'Holding out her wrists calmly for Bell-Captain Ayo’s bronze civic cuffs, Kriki meets your gaze squarely: **"My syndicate is finished the moment I testify against the serpent wearing Asani’s face. My marsh-runners know every floodgate, culvert, and canal blind-spot in Nantambu. What do you recommend to Bell-Captain Ayo and High Chronicler Sefu when we reach the watch-house?"**',
          options: [
            {
              id: 'opt-kriki-future-scouts',
              label: '[Civic Watch Pact] Recommend Kriki and her surrendered runners serve out restorative parole as Chime-Ringer flood scouts mapping Nantambu’s outer marshes!',
              tone: 'Inspiring',
              concludesConversation: true,
              setsFlag: 's6_swamp_complete',
              noticesSeedId: 'seed-b2-impostor-mayor',
              choice: {
                id: 's6_kriki_future',
                value: 'chime_ringer_scouts',
                summary: 'Recommended Kriki and her former swamp-runners serve restorative parole as Chime-Ringer flood and culvert scouts.',
                traits: ['merciful', 'civic'],
              },
              outcomes: {
                success:
                  'A genuine, fierce grin breaks across Kriki’s face: "Paid honest copper to keep snakes out of MY marshes? Ayo’s got himself the sharpest scouts in Nantambu!" You return the bismuth leopard to Jeweler Toku (granting Cinder-Whisker eternal peace!) and race to warn Woodcarver Gona! (Commission 9 Complete!)',
              },
            },
            {
              id: 'opt-kriki-future-sunbough',
              label: '[Restorative Mentorship] Ask High Chronicler Sefu to sponsor Kriki’s civic rehabilitation—putting her street smarts to work protecting Nantambu’s flood-orphans.',
              tone: 'Compassionate',
              concludesConversation: true,
              setsFlag: 's6_swamp_complete',
              noticesSeedId: 'seed-b2-impostor-mayor',
              choice: {
                id: 's6_kriki_future',
                value: 'orphan_advocate',
                summary: 'Sponsored Kriki’s restorative rehabilitation under High Chronicler Sefu to protect Nantambu’s dockside flood-orphans.',
                traits: ['compassionate', 'restorative'],
              },
              outcomes: {
                success:
                  'Kriki’s throat tightens softly: "If I can make sure no other dock-kid has to become a Marsh Queen just to eat... I’ll sign Sefu’s bond right now." You restore the bismuth leopard to Toku and sprint to warn Woodcarver Gona! (Commission 9 Complete!)',
              },
            },
            {
              id: 'opt-kriki-future-mada',
              label: '[Make Amends] Propose Kriki work off restitution repairing Mada’s Menagerie enclosures and handling canal reptiles honestly alongside Mada!',
              tone: 'Practical',
              concludesConversation: true,
              setsFlag: 's6_swamp_complete',
              noticesSeedId: 'seed-b2-impostor-mayor',
              choice: {
                id: 's6_kriki_future',
                value: 'mada_restitution',
                summary: 'Brokered direct restitution for Kriki to repair Mada’s Menagerie and put her reptile-handling talent to honest work.',
                traits: ['practical', 'just'],
              },
              outcomes: {
                success:
                  'Kriki snorts out a startled laugh: "Mada’s going to yell my ears off for a month—and honestly, I earned it. Deal!" You restore the bismuth leopard to Toku and hurry to warn Woodcarver Gona! (Commission 9 Complete!)',
              },
            },
            {
              id: 'opt-kriki-future-court',
              label: '[Strict Rule of Law] Keep her testimony strictly sealed for Nantambu’s magistrates—let full municipal court weigh her sentence fairly alongside her cooperation.',
              tone: 'Lawful',
              concludesConversation: true,
              setsFlag: 's6_swamp_complete',
              noticesSeedId: 'seed-b2-impostor-mayor',
              choice: {
                id: 's6_kriki_future',
                value: 'strict_court_trial',
                summary: 'Placed Kriki under formal Chime-Ringer witness protection to stand impartial municipal trial after exposing Salathar.',
                traits: ['lawful', 'stern'],
              },
              outcomes: {
                success:
                  'Kriki nods evenly—"Fair enough, Conversants. I did the crimes; I’ll stand before the bench once that impostor Mayor is unmasked." You restore the bismuth leopard to Toku and race to warn Woodcarver Gona! (Commission 9 Complete!)',
              },
            },
          ],
        },
      },
    },

    // ── COMMISSION 10: CARVING TROUBLE (WOODCARVER GONA & ASSASSIN AMBUSH) ───

    's6-woodcarver-visit': {
      id: 's6-woodcarver-visit',
      type: 'conversation',
      title: 'Woodcarver Gona’s Sun-Chisel Blueprints',
      location: 'Nantambu North Ring · Woodcarver Gona’s House & Yard',
      backdropUrl: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.url,
      restAvailability: 'short_only',
      introNarration:
        'Fragrant cedar shavings curl across the sunny cobbled courtyard of **Woodcarver Gona**, a gentle elderly sculptor whose tiny workshop smells of linseed oil and sandalwood. Showing him the **sun-chisel maker’s mark** from Session 4’s Wood Construct makes his wrinkled eyes widen in alarm!\n\n"Wait—my apprentice carved those interlocking timber joints for a hush-hush commission delivered to **Magistrate-Mayor Asani’s eastern manor**!" Gona whispers, pulling a brass **Garden Side-Gate Key** and rolled floodgate sketches from his workbench. Suddenly, a sharp whistle slices down from the cedar eaves above the courtyard—a black-cloaked **Serpentfolk-hired Assassin** drops from the roof alongside a shrieking **Giant Eagle**!',
      startTurnId: 'turn-gona-clue',
      returnNodeId: 's6-trials-hub',
      nextNodeId: 's6-woodcarver-ambush-combat',
      turns: {
        'turn-gona-clue': {
          id: 'turn-gona-clue',
          speakerName: 'Woodcarver Gona',
          speakerRole: 'Master Artisan · Target of Ambush',
          text: '"Take the manor side-gate key and my drainage blueprints, Conversants—duck!! Someone’s on the roof!!"',
          options: [
            {
              id: 'opt-gona-spot-assassin',
              label: '[Perception/Alertness] Spot the glint of poisoned steel along the thatched eaves and shove Woodcarver Gona behind his solid oak workbench!',
              topicTag: 'Protect Witness',
              checkAction: 'seek',
              dc: 22,
              isSecret: true,
              setsFlag: 's6_gona_shielded',
              nextTurnId: 'turn-gona-ambush-go',
              outcomes: {
                criticalSuccess:
                  'Lightning reflexes! You yank Gona cleanly behind the thick cedar slab a split-second before a black-fletched dart buries itself where his chest had been—completely spoiling the assassin’s opening kill-shot!',
                success:
                  'You get Gona safely inside the workshop doorway just as the hooded killer vaults into the courtyard!',
                failure:
                  'A shadow plunges off the roof beam before you can shout—draw steel fast to protect Gona!',
              },
            },
            {
              id: 'opt-gona-crafting-chisel',
              label: '[Crafting] Snatch Gona’s floodgate blueprint and memorize the weak eastern sluice wall before the killer drops!',
              topicTag: 'Manor Blueprints',
              skill: 'crafting',
              dc: 20,
              stayOnTurn: true,
              setsFlag: 's6_gona_sluice_noted',
              outcomes: {
                success:
                  'In two heartbeats you lock the whole estate geometry into memory: the east and west canal sluices were cut deliberately, and a dry servants’ stairwell runs right behind the northeast music room!',
                failure:
                  'You cram the rolled parchment safely inside your coat just as shingles clatter overhead!',
              },
            },
            {
              id: 'opt-gona-society-client',
              label: '[Society] Ask Gona who signed the hush-hush delivery receipt—did they use the emerald serpent-knot?',
              topicTag: 'Client Identity',
              stayOnTurn: true,
              setsFlag: 's6_gona_client_named',
              outcomes: {
                success:
                  'Gona gasps while ducking behind his cedar rack: "A tall clerk wearing Asani’s sash—only his collar smelled of river-slime and he stamped the bonus pouch in emerald wax!"',
              },
            },
            {
              id: 'opt-gona-nature-eagle',
              label: '[Nature] Read the diving war-eagle’s wing-angle and fling a cedar blanket across the hanging lanterns to spoil its swoop!',
              topicTag: 'Counter Eagle',
              skill: 'nature',
              dc: 20,
              setsFlag: 's6_gona_shielded',
              nextTurnId: 'turn-gona-ambush-go',
              outcomes: {
                success:
                  'The fluttering cedar cloth forces the Giant Eagle to flare high above Gona’s doorway, buying the elderly sculptor precious seconds to bolt inside!',
                failure:
                  'The eagle rips straight through the cloth with a piercing shriek as the assassin lands on the cobblestones!',
              },
            },
            {
              id: 'opt-gona-interpose',
              label: 'Step straight into the center of the cobbled courtyard and draw steel to meet the assassin head-on!',
              tone: 'Bold',
              nextTurnId: 'turn-gona-ambush-go',
              outcomes: {
                success:
                  'Steel rings against poisoned steel as the Giant Eagle swoops down through the hanging cedar lanterns!',
              },
            },
          ],
        },

        'turn-gona-ambush-go': {
          id: 'turn-gona-ambush-go',
          speakerName: 'Hooded Serpentfolk-Hired Assassin',
          speakerRole: 'Silencer · Bearing Emerald Serpent-Knot Writ',
          text: '"The Mirror-Tongue leaves no loose threads in Nantambu—hand over those blueprints and the old man!"',
          options: [
            {
              id: 'opt-gona-intimidate-killer',
              label: '[Intimidation DC 24] Warn the assassin that Kriki already flipped and Bell-Captain Ayo’s watch is closing in—surrender now!',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 24,
              concludesConversation: true,
              setsFlag: 's6_assassin_rattled',
              outcomes: {
                success:
                  'The assassin’s eyes widen behind the black scarf—"Frog-Foot TALKED?!"—rattling the killer’s poise right as battle erupts!',
                failure:
                  '"Dead scholars can’t testify!" the killer hisses, lunging across the cedar shavings!',
              },
            },
            {
              id: 'opt-gona-shield-bench',
              label: 'Lock a defensive ring in front of Gona’s workshop doorway so neither poisoned dart nor talons can touch him!',
              tone: 'Protective',
              concludesConversation: true,
              outcomes: {
                success:
                  'Woodcarver Gona stays safely sheltered behind your shields as the courtyard ambush erupts!',
              },
            },
            {
              id: 'opt-gona-fight-start',
              label: 'Protect Woodcarver Gona and capture the assassin’s Serpent-Knot Writ!',
              tone: 'Direct',
              concludesConversation: true,
              outcomes: {
                success:
                  'Wood shavings fly into the air as the courtyard ambush erupts!',
              },
            },
          ],
        },
      },
    },

    's6-woodcarver-ambush-combat': {
      id: 's6-woodcarver-ambush-combat',
      type: 'combat',
      title: 'Ambush at Woodcarver Gona’s House',
      location: 'Nantambu North Ring · Woodcarver Gona’s Courtyard',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK2_ENCOUNTER_MAP.woodcarverAmbush),
      victoryFlag: 's6_woodcarver_saved',
      victoryNarration:
        'Unscathed behind his oak workbench, **Woodcarver Gona** emerges beaming with relief and presses the heavy brass **Flooded Manor Side-Gate Key** and his architectural drainage sketch into your palm! From the defeated assassin’s belt you seize a waterproof parchment stamped with the emerald serpent-knot: **"Silence the carver; report to Salathar at Asani’s north hearth before midnight."** (Commission 10 Complete!)',
      allowPostCombatRecovery: true,
      nextNodeId: 's6-trials-hub',
    },

    // ── SESSION 6 DEBRIEF: LEVEL 7 ADVANCEMENT ───────────────────────────────

    's6-debrief': {
      id: 's6-debrief',
      type: 'debrief',
      title: 'All Ten Commissions Resolved — Level 7 Reached!',
      location: 'The Magaambya · Council of Five Houses',
      xpAward: 1000,
      // 450 gp for the party of four.
      goldAwardPerPc: 112.5,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      setsFlag: 's6_chapter2b_done',
      baseSummary:
        'Every single civic commission across Nantambu’s concentric canals has been answered! From Furnace-Pot Uba’s cliffside kiln and Cascade Falls’ relocated Jungle Drakes to Kriki’s stunning sworn confession and the assassin’s **Serpent-Knot Writ** naming **"Salathar the Mirror-Tongue,"** the whole conspiracy now stands exposed.\n\n**High Chronicler Sefu**, **Lore-Keeper Tunde Osei**, and **Bell-Captain Ayo** commend your cohort to **Level 7**—equipping you for tomorrow night’s decisive infiltration of **Magistrate-Mayor Asani’s Flooded Manor**!',
      chronicleSummary:
        'Completed Book 2, Chapter 2B (Trials of Nantambu): resolved Furnace-Pot Uba’s Fiery Debt, relocated Cascade Falls’ Jungle Drakes, arrested Lady Frog-Foot (Kriki) in Thieves’ Swamp, rescued Woodcarver Gona, recovered the Flooded Manor key, and advanced to Level 7.',
      nextArcTeaser:
        'Next in Chapter 7 (The Flooded Manor & Graduation): the writ names Salathar the Mirror-Tongue, and the trail ends at Magistrate-Mayor Asani’s flooded canal estate.',
    },
  },
};
