import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK4_ENCOUNTER_MAP } from './encountersBook4';
import { SUNBOUGH_BOOK4_MAPS } from './maps';
import { S14_IXAMA_CHIME_NODE } from './crossBookMysteries';

/**
 * Book 4, Chapter 3A: The Golden City of Osibura (Level 14).
 * Session 14 of Canopy of a Thousand Voices ("Secrets of the Sun-Temple").
 *
 * Covers:
 * - Howling Canopy Trek Hub (24×32 enlarged maps):
 *   - Canopy Brawler Pillars: Honorable Grappling Match peaceful bypass (+2 greater
 *     striking greater flaming kukri!) OR live severe ambush (`canopyBrawlerAttack`).
 *   - Blossoming Overgrowth Clearing: Emotion Seekers (`emotionSeekers`, Dread-Vine Stalkers).
 *   - Outer Pillar Perimeter: First Contact with Four Gold Defenders (Druids & Sunbough
 *     spirit masks reveal their reverence for Osibura’s founder!) (`firstContactGoldDefenders`).
 *   - Golden Tangle Clearing: Gold Renewed Slag Garrisons (`goldRenewed`).
 * - Grand Reception inside the Golden City of Osibura: Oracle Umanja & 50-foot ancient
 *   arboreal Elder Dimari recognizing Sunbough spirit masks and ancient kinship!
 * - Osibura Golden City Life Hub: Practical Research & Bazaar of Favors (Treasure Points
 *   0–4), Shimmering Home Stegosaurus Stampede noncombat rescue, and the chilling
 *   Nemesis Well blue-green abyssal vision!
 * - Brass War-Horns across the Howling Canopy — Wakena’s army has found the trail!
 */
export const SUNBOUGH_SESSION_14_GOLDEN_CITY: SessionModule = {
  id: 'sunbough-s14-golden-city',
  schemaVersion: 2,
  sessionNumber: 14,
  title: 'The Golden City of Osibura',
  subtitle: 'Book 4, Chapter 3A · Howling Canopy, Canopy Wrestling, Elder Dimari & Nemesis Well',
  golarionRegion: 'The Howling Canopy, Golden Tangle & The Hidden City of Osibura',
  levelRange: { min: 14, max: 14 },
  advancementXp: 500,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Oracle Umanja & Elder Dimari',
  summary:
    'Follow the Golden Plate Map across the primordial Howling Canopy—pinning a four-armed Canopy Brawler champion in wrestling, surviving Dread-Vine Stalkers, and braving the self-reforming Gold Defenders of the Golden Tangle—to enter the legendary hidden city of Osibura. Meet Oracle Umanja and the 50-foot ancient arboreal Elder Dimari, earn Bazaar Treasure Points, calm a Stegosaurus Stampede, and pierce the Nemesis Well’s terrifying vision just as Mzalan war-horns split the jungle!',
  continuityNotes:
    'Follows directly from Session 13’s Golden Plate Map discovery and builds all Osibura bonds, Bazaar Treasure Points, and Nemesis Well premonitions heading immediately into Session 15’s five-wave Siege of Osibura.',
  foreshadowingSeeds: [
    {
      id: 'seed-b4-nemesis-well-book6',
      title: 'The Blue-Green Shadow Beneath Osibura’s Nemesis Well',
      hintText:
        'A brief eruption of freezing blue-green smoke at Osibura’s central well reveals both Wakena’s approaching banners AND an ancient winged calamitous shadow linked to the King of Biting Ants in Book 6!',
      originSession: 14,
      status: 'seeded',
      triggerFlag: 's14_nemesis_well_vision',
    },
    {
      id: 'seed-b4-dimari-sunmage',
      title: 'Elder Dimari’s Recognition of Sunbough Spirit Masks',
      hintText:
        'The 50-foot ironwood guardian recognizes your cohort’s Sunbough masks immediately—whispering that he last walked beside their creator, the First Sun-Mage, millennia ago!',
      originSession: 14,
      status: 'seeded',
      triggerFlag: 's14_dimari_kinship_sparked',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s14-osibura-wonder',
      question:
        'After weeks of Mzala’s strict three-strike edicts and sun-scorched paranoia, stepping into Osibura’s living-gold canopies—where generosity replaces coin at the Bazaar of Favors—felt like entering another age. What moment in Osibura stayed with you most?',
      priority: 15,
      dmNote: 'Contrasts Osibura’s warm utopian peace with Mzala’s tension right before the Siege.',
    },
    {
      id: 'refl-s14-brawler-wrestling',
      question:
        'Out beneath the mossy Jungle Pillars, strength met respect when four-armed Canopy Brawlers challenged your cohort. Did you win their cheering friendship in the grappling ring, or carve your way through?',
      priority: 14,
      dmNote: 'Celebrates the memorable Chapter 3A Canopy Brawler wrestling bout.',
    },
    {
      id: 'refl-s14-nemesis-well',
      question:
        'The Nemesis Well’s freezing blue-green premonition showed both Mzala’s golden spears at the gate AND a darker cosmic enemy still waiting beyond Book 4. How did your character steady their heart when the war-horns sounded?',
      requiresFlag: 's14_nemesis_well_vision',
      priority: 13,
      dmNote: 'Builds dramatic momentum directly into Session 15.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's14-brawler-parley',
      defaultTargetId: 's14-brawler-combat',
      targetNodeId: 's14-canopy-trek-hub',
      requiresFlag: 's14_canopy_wrestling_won',
      label: 'Pin the Four-Armed Canopy Brawler Alpha in an Honorable Wrestling Bout (Full 120 XP Peaceful Bypass & +2 Greater Flaming Kukri!)',
      xpReward: 120,
    },
  ],
  startNodeId: 's14-canopy-trek-hub',
  nodes: {
    // ── 1. HOWLING CANOPY TREK HUB (24×32 ENLARGED JUNGLE MAPS) ────────────
    's14-canopy-trek-hub': {
      id: 's14-canopy-trek-hub',
      type: 'hub',
      title: 'The Howling Canopy & Golden Tangle Trek (24×32)',
      location: 'Deep Riverland Rainforest · Path of the Golden Plate Map',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.junglePillars.url,
      restAvailability: 'full',
      narration:
        'Emerald mist coils around ironwood giants three hundred feet tall as the **Golden Plate Map** hums softly in your palm, guiding your cohort along forgotten moss-draped colonnades toward the **Golden Tangle**. Four legendary trials bar the hidden road to **Osibura**—from four-armed **Canopy Brawlers** who prize honorable wrestling above bloodshed, to psychic **Dread-Vine Stalkers**, to the gleaming, self-reforming **Gold Defenders** who guard the city’s outer boundary!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 3,
      segmentMinutes: 120,
      climaxNodeId: 's14-osibura-reception',
      climaxLabel: 'Part the Golden Tangle -> Grand Reception in the Golden City of Osibura!',
      leads: [
        {
          id: 'lead-s14-canopy-brawlers',
          title: 'Trial 1 · Ancient Jungle Pillars: Canopy Brawler Wrestling Challenge',
          location: 'Howling Canopy · Mossy Stone Colonnade (24×32)',
          category: 'Conversation',
          description: 'Answer a four-armed Canopy Brawler champion’s grappling challenge cleanly—or fight through the pillars!',
          targetNodeId: 's14-brawler-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s14-emotion-seekers',
          title: 'Trial 2 · Blossoming Overgrowth: Emotion Seekers',
          location: 'Howling Canopy · Crimson Vine Clearing (24×32)',
          category: 'Optional Combat',
          description: 'Endure the psychic dread of twin carnivorous Dread-Vine Stalkers coiled inside the dead ironwood snag!',
          targetNodeId: 's14-emotion-seekers-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s14-first-contact',
          title: 'Trial 3 · Outer Boundary Pillars: First Contact with Gold Defenders',
          location: 'Golden Tangle Perimeter · Gilded Colonnade (24×32)',
          category: 'Optional Combat',
          description: 'Notice how the four towering Gold Defenders pause in silent reverence before Druids and Sunbough spirit masks!',
          targetNodeId: 's14-first-contact-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s14-gold-renewed',
          title: 'Trial 4 · Golden Tangle Clearing: Gold Renewed Slag Garrisons',
          location: 'Inner Golden Tangle · Liquid-Gold Roots (24×32)',
          category: 'Optional Combat',
          description: 'Survive Osibura’s final self-forging golden test so the shimmering vine-gates swing wide!',
          targetNodeId: 's14-gold-renewed-combat',
          timeCostSegments: 1,
        },
      ],
    },

    // ── 1A. CANOPY BRAWLER WRESTLING PARLEY (PEACEFUL BYPASS) OR COMBAT ────
    's14-brawler-parley': {
      id: 's14-brawler-parley',
      type: 'conversation',
      title: 'Ancient Jungle Pillars: The Canopy Brawler Alpha’s Challenge',
      location: 'Howling Canopy · Mossy Colonnade',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.junglePillars.url,
      introNarration:
        'Three muscular, four-armed **Canopy Brawlers** drop lightly from the carved stone pillars, thumping their chests in booming rhythmic beats! Their towering alpha—wearing a gleaming **+2 greater striking greater flaming kukri** strapped across his back—draws a wide circle in the moss with one claw and grins fiercely.',
      startTurnId: 'turn-s14-brawler-1',
      returnNodeId: 's14-brawler-combat',
      nextNodeId: 's14-brawler-combat',
      turns: {
        'turn-s14-brawler-1': {
          id: 'turn-s14-brawler-1',
          speakerName: 'Canopy Brawler Champion',
          speakerRole: 'Sovereign of the Mossy Pillars',
          text: '"HO! Two-arms walking our ancient stones! Pay steel, pay blood—OR step into the moss ring and wrestle me fair, three falls, no lethal blades! Pin me clean, and you take my fire-blade AND walk our pillars as honored kin!"',
          options: [
            {
              id: 'opt-s14-braw-sense',
              label: '[Secret Sense Motive / Nature] Gauge whether the Canopy Brawler Alpha truly honors wrestling rules without ambush.',
              skill: 'nature',
              dc: 30,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's14_brawler_honor_known',
              outcomes: {
                criticalSuccess:
                  'One hundred percent genuine! Canopy Brawlers live for joyful athletic contests—pinning their Alpha cleanly wins ecstatic cheers, safe passage, AND his prized **+2 greater striking greater flaming kukri**!',
                success:
                  'He means every word; honorable wrestling is sacred custom along these pillars.',
                failure:
                  'His booming laughter and four flexing arms make him look equally eager for a bout or a brawl.',
              },
            },
            {
              id: 'opt-s14-braw-athletics',
              label: '[Athletics] Step into the moss circle and meet all four arms in a roaring exhibition grappling match! (Peaceful Bypass)',
              skill: 'athletics',
              dc: 33,
              setsFlag: 's14_canopy_wrestling_won',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'BOOM! You slip past his upper clinch, pivot cleanly on his own momentum, and drop the four-armed Alpha flat onto the soft moss! All three Brawlers erupt in thunderous applause, press the **+2 Greater Striking Greater Flaming Kukri** into your hands, and escort you safely past the pillars! (Full 120 XP Peaceful Bypass!)',
                success:
                  'After three breathless, grinning falls, you lock his shoulders cleanly! The Alpha roars with delight, gifting his **Flaming Kukri** and waving your cohort onward in friendship! (Full 120 XP Peaceful Bypass!)',
                failure:
                  'He flips you onto the moss with a booming laugh—"Good try, two-arms! Now let’s test real claws!"',
              },
            },
            {
              id: 'opt-s14-braw-acrobatics',
              label: '[Acrobatics / Performance] Use dazzling pillar-vaulting footwork and sweeping balance throws to outmaneuver the Alpha’s reach! (Peaceful Bypass)',
              skill: 'acrobatics',
              dc: 33,
              setsFlag: 's14_canopy_wrestling_won',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your lightning-fast balance throw spins the Alpha cleanly out of the ring! Laughing helplessly, he tosses you his **+2 Greater Flaming Kukri** and salutes you as Pillar Champions! (Full 120 XP Peaceful Bypass!)',
                failure:
                  'A lower pair of arms snags your ankle mid-leap—turning the bout into a wild clearing fight!',
              },
            },
            {
              id: 'opt-s14-braw-refuse',
              label: '[Intimidation] Refuse the wrestling ring and brandish Sunbough spells to force the pillars open.',
              skill: 'intimidation',
              dc: 32,
              concludesConversation: true,
              outcomes: {
                success:
                  'The Brawlers hoot indignantly at the slight—vaulting onto the colonnade to settle things the hard way!',
                failure:
                  'The three four-armed champions roar and leap into combat across the mossy stones!',
              },
            },
          ],
        },
      },
    },

    's14-brawler-combat': {
      id: 's14-brawler-combat',
      type: 'combat',
      victoryFlag: 's14_brawler_combat_won',
      title: 'Howling Canopy Pillars: Canopy Brawler Ambush',
      location: 'Howling Canopy · Ancient Jungle Pillars (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.canopyBrawlerAttack),
      allowPostCombatRecovery: true,
      nextNodeId: 's14-canopy-trek-hub',
    },

    // ── 1B. EMOTION SEEKERS COMBAT ─────────────────────────────────────────
    's14-emotion-seekers-combat': {
      id: 's14-emotion-seekers-combat',
      type: 'combat',
      victoryFlag: 's14_emotion_seekers_combat_won',
      title: 'Howling Canopy Overgrowth: Emotion Seekers',
      location: 'Howling Canopy · Blossoming Overgrowth Clearing (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.emotionSeekers),
      allowPostCombatRecovery: true,
      nextNodeId: 's14-canopy-trek-hub',
    },

    // ── 1C. FIRST CONTACT WITH GOLD DEFENDERS (MASK CLUE + COMBAT) ─────────
    's14-first-contact-parley': {
      id: 's14-first-contact-parley',
      type: 'conversation',
      title: 'Outer Perimeter: Four Gold Defenders of the Tangle',
      location: 'Golden Tangle Boundary · Gilded Colonnade',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.junglePillars.url,
      introNarration:
        'Four gleaming, twelve-foot-tall statues of living hammered gold step smoothly from the vine-wrapped pillars! Yet as they raise resonant golden glaives, all four constructs abruptly hesitate for a single eerie second—tilting their unblinking visors directly toward your **Sunbough spirit masks** and any Druid charms in your cohort!',
      startTurnId: 'turn-s14-gold-1',
      returnNodeId: 's14-first-contact-combat',
      nextNodeId: 's14-first-contact-combat',
      turns: {
        'turn-s14-gold-1': {
          id: 'turn-s14-gold-1',
          speakerName: 'Gold Defender Sentinels',
          speakerRole: 'Wards of Osibura’s Golden Tangle',
          text: 'Chime-like harmonic tones vibrate from the gilded chestplates—*they recognize the ancient craftsmanship of Sunbough*, yet their millennia-old standing orders still demand a trial of peaceful resilience before the perimeter parts!',
          options: [
            {
              id: 'opt-s14-gd-arcana',
              label: '[Secret Arcana / Nature] Analyze why living-gold constructs hesitate before Sunbough spirit masks!',
              skill: 'arcana',
              dc: 31,
              isSecret: true,
              setsFlag: 's14_gold_mask_link_known',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Astonishing! Their harmonic wards were co-woven by a contemporary of Sunbough’s **First Sun-Mage**! They won’t strike lethal blows against fallen masked scholars—this is an automated proving-trial guarding Osibura’s outer gate!',
                success:
                  'The Gold Defenders’ hesitation proves Osibura shares an ancient founding bond with Sunbough Collegium!',
                failure:
                  'Their resonant chime rises into a battle cadence—brace for the gilded sentinels!',
              },
            },
            {
              id: 'opt-s14-gd-masks',
              label: '[Diplomacy / Nature] Hold your Sunbough spirit masks openly forward and speak the Collegium’s greeting of peace.',
              skill: 'nature',
              dc: 31,
              setsFlag: 's14_gold_peace_greeting',
              concludesConversation: true,
              outcomes: {
                success:
                  'All four Gold Defenders bow slightly in ancient protocol—fighting only with restrained trial-form while guiding you toward the inner gate!',
                failure:
                  'The chimes ring louder as the four golden guardians advance in measured formation!',
              },
            },
            {
              id: 'opt-s14-gd-crafting',
              label: '[Secret Crafting] Check the shimmering veins beneath the soil—spot how damaged gold reforms into new garrisons!',
              skill: 'crafting',
              dc: 31,
              isSecret: true,
              concludesConversation: true,
              outcomes: {
                success:
                  'Liquid living-gold flows beneath the roots—meaning even felled sentinels will melt and re-forge ahead in the inner clearing (**Gold Renewed**)!',
                failure:
                  'The gilded constructs close smoothly across the mossy flagstones!',
              },
            },
            {
              id: 'opt-s14-gd-position',
              label: '[Athletics] Fan out cleanly around the carved pillars so the four sentinels cannot box your casters in!',
              skill: 'athletics',
              dc: 30,
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort claims crisp cover across the colonnade as the golden trial begins!',
                failure:
                  'Four pairs of gilded glaives sweep down in gleaming arcs—defend the line!',
              },
            },
          ],
        },
      },
    },

    's14-first-contact-combat': {
      id: 's14-first-contact-combat',
      type: 'combat',
      victoryFlag: 's14_first_contact_combat_won',
      title: 'First Contact: Four Gold Defenders of the Tangle',
      location: 'Golden Tangle Outer Perimeter (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.firstContactGoldDefenders),
      allowPostCombatRecovery: true,
      nextNodeId: 's14-canopy-trek-hub',
    },

    // ── 1D. GOLD RENEWED COMBAT ────────────────────────────────────────────
    's14-gold-renewed-combat': {
      id: 's14-gold-renewed-combat',
      type: 'combat',
      victoryFlag: 's14_gold_renewed_combat_won',
      title: 'Gold Renewed: Reformed Slag Garrisons',
      location: 'Inner Golden Tangle Clearing (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.goldRenewed),
      allowPostCombatRecovery: true,
      nextNodeId: 's14-canopy-trek-hub',
    },

    // ── 2. GRAND RECEPTION IN OSIBURA: ORACLE UMANJA & ELDER DIMARI ────────
    's14-osibura-reception': {
      id: 's14-osibura-reception',
      type: 'conversation',
      title: 'Gates of the Golden City: Oracle Umanja & Elder Dimari',
      location: 'The Golden City of Osibura · Canopy Welcome Plaza',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
      introNarration:
        'A shimmering curtain of living golden vines parts smoothly before you—and your breath catches! Cradled inside a sunlit emerald valley stands **Osibura**, a radiant city of woven golden terraces, sparkling aqueducts, gentle tame dinosaurs grazing alongside children, and crystal chimes humming in the canopy breeze. Waiting beneath the central archway are warm, silver-braided halfling **Oracle Umanja**—and towering fifty feet above the plaza, **Elder Dimari**, an ancient living ironwood arboreal whose gilded leaves rustle with astonished joy the moment his deep amber eyes spot your **Sunbough spirit masks**!',
      startTurnId: 'turn-s14-rec-1',
      returnNodeId: 's14-osibura-hub',
      nextNodeId: 's14-osibura-hub',
      turns: {
        'turn-s14-rec-1': {
          id: 'turn-s14-rec-1',
          speakerName: 'Elder Dimari & Oracle Umanja',
          speakerRole: '50-Foot Arboreal Root-Warden & Civic Oracle of Osibura',
          text: 'Elder Dimari’s voice rolls like gentle summer thunder across the plaza: *"Masks of living wood... woven in the cadence of the First Sun-Mage himself! Welcome home, children of Sunbough!"* Oracle Umanja clasps your hands warmly: *"For centuries no outsiders walked our plaza without malice—tell us quickly, friends: what urgent wind brings Lore-Speakers to Osibura?"*',
          options: [
            {
              id: 'opt-s14-rec-warn-wakena',
              label: '[Diplomacy] Present the Golden Plate Map openly and warn Umanja and Dimari that Sol-King Wakena has hunted rumors of Osibura for a century!',
              skill: 'diplomacy',
              dc: 30,
              setsFlag: 's14_dimari_kinship_sparked',
              nextTurnId: 'turn-s14-rec-2',
              outcomes: {
                criticalSuccess:
                  'Oracle Umanja’s warm smile turns fiercely focused while Elder Dimari bows his colossal crown in gratitude: *"Your honesty may have just saved every soul beneath my boughs. Stay, share our bread, and help us prepare our wards!"*',
                success:
                  'Umanja and Dimari take your warning seriously immediately, opening Osibura’s entire **Bazaar of Favors** and archives to your cohort!',
                failure:
                  'Umanja murmurs that the Golden Tangle has held back armies for ages, yet Elder Dimari listens with grave attentiveness.',
              },
            },
            {
              id: 'opt-s14-rec-sense-dimari',
              label: '[Secret Sense Motive] Sense the ancient, bittersweet longing beneath Elder Dimari’s joy at seeing Sunbough spirit masks.',
              dc: 31,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's14_dimari_longing_read',
              outcomes: {
                criticalSuccess:
                  'Elder Dimari has kept a lonely thousand-year vigil waiting for scholars worthy of his oldest secret—that the **First Sun-Mage** did NOT perish, and still walks beyond a hidden **Crimson Gate**! Earning Osibura’s trust will inspire him to travel back to Sunbough with you!',
                success:
                  'Dimari carries a profound secret meant specifically for Sunbough Collegium’s finest Lore-Speakers.',
                failure:
                  'The ancient arboreal’s slow seasonal rhythm is too vast to read at a glance.',
              },
            },
            {
              id: 'opt-s14-rec-nature',
              label: '[Nature] Kneel and press your palm to Elder Dimari’s mossy golden root-bark in traditional Sunbough greeting.',
              skill: 'nature',
              dc: 30,
              setsFlag: 's14_dimari_kinship_sparked',
              nextTurnId: 'turn-s14-rec-2',
              outcomes: {
                criticalSuccess:
                  'Golden blossoms burst along Dimari’s lowest branches! The entire plaza cheers as you are named **Honored Guests of the Canopy** (+1 immediate Bazaar standing!)',
                success:
                  'Warm primal resonance ripples through your spirit masks—sealing immediate kinship with the ancient tree-sage!',
                failure:
                  'Dimari rumbles softly in courteous welcome as Umanja invites you into the golden plaza.',
              },
            },
            {
              id: 'opt-s14-rec-society',
              label: '[Society] Share news of Mzala’s recent open-gate reforms and how Sunbough still upholds the First Sun-Mage’s ideals.',
              skill: 'society',
              dc: 30,
              setsFlag: 's14_dimari_kinship_sparked',
              nextTurnId: 'turn-s14-rec-2',
              outcomes: {
                success:
                  'Oracle Umanja beams, pleased to learn that Mzala’s people themselves yearn for peace even under Wakena’s shadow.',
                failure:
                  'Umanja listens thoughtfully, inviting you to experience Osibura’s daily life firsthand.',
              },
            },
          ],
        },
        'turn-s14-rec-2': {
          id: 'turn-s14-rec-2',
          speakerName: 'Oracle Umanja',
          speakerRole: 'Civic Leader of Osibura',
          text: '"While Elder Dimari checks the outer root-wards against Mzalan scouts, please make Osibura your home! Visit our **Bazaar of Favors**—where kindness and scholarship earn **Treasure Points** instead of greedy gold—walk among our **Shimmering Home** dinosaur gardens, and sit beside our ancient **Nemesis Well**."',
          options: [
            {
              id: 'opt-s14-r2-bazaar',
              label: 'Thank Oracle Umanja warmly and offer to share Sunbough Lore-Speaker lessons at the Bazaar of Favors.',
              tone: 'Generous',
              concludesConversation: true,
              outcomes: {
                success:
                  'Citizens press sweet mango-nectar cups and woven golden sashes into your arms as Osibura welcomes you!',
              },
            },
            {
              id: 'opt-s14-r2-research',
              label: 'Ask Elder Dimari permission to conduct Practical Research on Osibura’s living-gold flora.',
              tone: 'Scholarly',
              concludesConversation: true,
              outcomes: {
                success:
                  'Dimari gestures toward the sunlit botanical terraces—"Study freely, kin of Sunbough—just beware the secret well’s deeper visions!"',
              },
            },
            {
              id: 'opt-s14-r2-wards',
              label: 'Offer to inspect the outer Golden Wall alongside Osibura’s Twice-Honored Spirits in case trouble arrives swiftly.',
              tone: 'Vigilant',
              concludesConversation: true,
              outcomes: {
                success:
                  'Umanja nods appreciatively, introducing you to the luminous rooftop guardian spirits who watch over the city.',
              },
            },
            {
              id: 'opt-s14-r2-well',
              label: 'Ask curiously why such a joyful sanctuary keeps a monument called the "Nemesis Well" at its heart.',
              tone: 'Curious',
              concludesConversation: true,
              outcomes: {
                success:
                  'Umanja’s eyes grow solemn: *"It remembers the great shadow Osibura was built to outlast. Peer into it only when your mind is clear..."*',
              },
            },
          ],
        },
      },
    },

    // ── 3. OSIBURA GOLDEN CITY LIFE HUB ────────────────────────────────────
    's14-osibura-hub': {
      id: 's14-osibura-hub',
      type: 'hub',
      title: 'Life in the Golden City — Bazaar, Stampede & Nemesis Well',
      location: 'The Golden City of Osibura · Living-Gold Terraces',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
      restAvailability: 'full',
      narration:
        'Golden morning sun gleams across Osibura’s open-air pavilions and terraced vine-gardens. Before the jungle horizon darkens, spend peaceful, deeply rewarding days exploring **Osibura’s Bazaar of Favors** (earning and redeeming **Treasure Points 0–4** + conducting **Osibura Practical Research**!), rescuing citizens during a sudden **Stegosaurus Stampede** in the **Shimmering Home**, and confronting the chilling blue-green eruption at the **Nemesis Well**! *(Tip: Use the **Sun-Temple & Siege** Campus Hub tab to run Osibura Practical Research and redeem Bazaar Treasure Points!)*',
      maxTimeSegments: 3,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 120,
      climaxNodeId: 's14-nemesis-well-scene',
      climaxLabel: 'Peer into the Nemesis Well -> Premonition & Brass War-Horns in the Jungle!',
      leads: [
        {
          id: 'lead-s14-bazaar-research',
          title: 'Bazaar of Favors & Living-Gold Canopy: Practical Research & Treasure Points',
          location: 'Osibura · Central Favor Pavilion',
          category: 'Investigation',
          description: 'Trade Sunbough stories, study living-gold flora, and weigh the Secret Gamble to earn Bazaar Treasure Points (0–4)!',
          targetNodeId: 's14-bazaar-of-favors',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s14-stampede',
          title: 'The Shimmering Home: Stegosaurus Stampede Noncombat Rescue!',
          location: 'Osibura · Orchard Terrace & Dinosaur Pasture',
          category: 'Investigation',
          description: 'Calm panicked armored stegosauruses spooked by distant jungle tremors without harming a single beast or villager!',
          targetNodeId: 's14-stegosaurus-stampede',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s14-ixama-chimes',
          title: 'Secret Terrace · Living-Gold Chime Arch of Cloud Dragon Ixama',
          location: 'Osibura · Upper Wind-Chime Arch',
          category: 'Investigation',
          description: 'Sound Cloud Dragon Ixama’s ascending four-tone cadence to charge Osibura’s acoustic ward against General Workana’s coming siege.',
          targetNodeId: S14_IXAMA_CHIME_NODE.id,
          timeCostSegments: 0,
        },
      ],
    },

    [S14_IXAMA_CHIME_NODE.id]: S14_IXAMA_CHIME_NODE,

    // ── 3A. BAZAAR OF FAVORS & OSIBURA PRACTICAL RESEARCH ──────────────────
    's14-bazaar-of-favors': {
      id: 's14-bazaar-of-favors',
      type: 'conversation',
      title: 'Bazaar of Favors: Living-Gold Lore & The Secret Gamble',
      location: 'Osibura · Sunlit Favor Pavilion',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
      introNarration:
        'Under silk canopies woven with spun gold thread, Osibura’s artisans exchange exquisite runes, elixirs, and ancient lore purely for acts of kindness and illuminating insights—never cold coins! Elder scholar **Mekena** invites your cohort to examine an intricate living-gold seed-lens, while whispering of a deeper **Secret Gamble** vault hidden beneath the bazaar.',
      startTurnId: 'turn-s14-baz-1',
      returnNodeId: 's14-osibura-hub',
      nextNodeId: 's14-osibura-hub',
      turns: {
        'turn-s14-baz-1': {
          id: 'turn-s14-baz-1',
          speakerName: 'Bazaar-Keeper Mekena',
          speakerRole: 'Curator of Osibura’s Bazaar of Favors',
          text: '"Welcome, Sunbough teachers! Share a wonder of Kafira or help mend our living-gold chimes, and the Bazaar repays you in **Treasure Points**—good for Greater Elixirs, Rune Transfers, or rare sanctuary gifts. Or... if you dare test your wits on the ancient Sun-Mage cipher, double Treasure Points await!"',
          options: [
            {
              id: 'opt-s14-baz-gamble',
              label: '[Arcana / Nature] Take the Secret Gamble—weave Sunbough branch magic into the living-gold seed-lens to unlock Double Treasure Points!',
              skill: 'arcana',
              dc: 32,
              setsFlag: 's14_bazaar_gamble_won',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Brilliant golden rings blossom across the pavilion! Mekena gasps in awe—awarding **2 Treasure Points**, a rare sanctuary charm, AND praising your cohort’s mastery to Elder Dimari!',
                success:
                  'The ancient cipher chimes in pure harmony—earning **2 Treasure Points** cleanly without risking civic trust!',
                failure:
                  'The chime sparks mildly with golden pollen—Mekena chuckles kindly and still credits your earnest study.',
              },
            },
            {
              id: 'opt-s14-baz-craft',
              label: '[Crafting] Repair three cracked golden aqueduct valves for the bazaar’s tea-gardens to earn steady community Treasure Points.',
              skill: 'crafting',
              dc: 30,
              setsFlag: 's14_bazaar_favors_earned',
              concludesConversation: true,
              outcomes: {
                success:
                  'Cool mountain water splashes through the gilded fountains once more! Grateful bakers and rune-smiths shower your cohort with Treasure Point vouchers and fresh fruit.',
                failure:
                  'Your temporary brass patches hold cleanly, winning warm smiles across the stalls.',
              },
            },
            {
              id: 'opt-s14-baz-teach',
              label: '[Performance / Diplomacy] Hold an impromptu afternoon storytelling circle for Osibura’s children about Kafira, Sunbough, and Cloud Dragon Ixama!',
              skill: 'performance',
              dc: 29,
              setsFlag: 's14_bazaar_favors_earned',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Even Oracle Umanja sits cross-legged in the grass listening! The entire terrace votes your cohort **Honorary Story-Singers of Osibura**, gifting rare Greater Healing Elixirs for the coming siege!',
                success:
                  'Laughter rings beneath the golden boughs as grateful parents bestow Bazaar Treasure Points and woven talismans.',
                failure:
                  'The children still cheer enthusiastically for every dragon impression, leaving spirits high across the square!',
              },
            },
            {
              id: 'opt-s14-baz-recall',
              label: '[Secret Society / Occultism] Notice the subtle wards hidden inside the Bazaar’s trade tokens—learn how Osibura erases unwanted memories from intruders!',
              skill: 'occultism',
              dc: 31,
              isSecret: true,
              setsFlag: 's14_memory_ritual_hint',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Aha! Osibura’s ultimate defense isn’t slaughter—it’s a city-wide **Mass Memory-Wipe Ritual** capable of making an entire invading army forget the road here without massacring Mzala’s soldiers! That knowledge will be vital in Session 15!',
                success:
                  'You recognize gentle mind-veiling runes woven into Osibura’s golden filigree—hinting at how the city stayed hidden for centuries.',
                failure:
                  'The intricate gold-work appears purely ornamental at first glance.',
              },
            },
          ],
        },
      },
    },

    // ── 3B. SHIMMERING HOME: STEGOSAURUS STAMPEDE RESCUE ───────────────────
    's14-stegosaurus-stampede': {
      id: 's14-stegosaurus-stampede',
      type: 'conversation',
      title: 'The Shimmering Home: Stegosaurus Stampede Rescue!',
      location: 'Osibura · Orchard Terrace & Herbivore Pasture',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
      introNarration:
        'A low, ominous rumble trembles through the jungle floor far to the west—and inside Osibura’s peaceful **Shimmering Home** orchard, four massive, sunlit-plated **Stegosauruses** rear in sudden terror! Heavy spiked tails whip past fragile ceramic kilns and a terrified cluster of orchard apprentices as the herd bolts straight toward the terraced market stairs!',
      startTurnId: 'turn-s14-stego-1',
      returnNodeId: 's14-osibura-hub',
      nextNodeId: 's14-osibura-hub',
      turns: {
        'turn-s14-stego-1': {
          id: 'turn-s14-stego-1',
          speakerName: 'Orchard-Keeper Talia',
          speakerRole: 'Osibura Dinosaur Tender',
          text: '"Watch out! Something huge out in the deep jungle spooked the matriarch—don’t hurt them, please! They’re gentle giants, just panicked—help me turn the herd before they crush the terrace bridge!"',
          options: [
            {
              id: 'opt-s14-stego-nature',
              label: '[Nature] Vault onto the orchard wall and weave a soothing primal cadence—matching the matriarch’s breathing to calm the whole herd!',
              skill: 'nature',
              dc: 32,
              setsFlag: 's14_stampede_rescued',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The lead Stegosaurus skids to a gentle halt inches from your outstretched palm, nuzzling your Sunbough spirit mask with a grateful snort! Zero injuries, zero broken kilns, and **+1 Bonus Treasure Point** from cheering citizens!',
                success:
                  'The herd slows cleanly into the soft fern meadow—every apprentice and beast safe and sound!',
                failure:
                  'Two beasts veer safely aside while you dive in to pull a stumbling apprentice clear of a sweeping tail—saving everyone despite a shattered fruit cart!',
              },
            },
            {
              id: 'opt-s14-stego-athletics',
              label: '[Athletics / Acrobatics] Sprint across the terrace rail to hoist the trapped apprentices up onto the golden roof-boughs while redirecting the herd!',
              skill: 'athletics',
              dc: 32,
              setsFlag: 's14_stampede_rescued',
              concludesConversation: true,
              outcomes: {
                success:
                  'With heroic timing you sweep every child safely onto the wide ironwood boughs and guide the herd harmlessly into the lower meadow!',
                failure:
                  'You take a bruising shoulder-graze while shielding the last apprentice cleanly—earning tearful gratitude from Orchard-Keeper Talia!',
              },
            },
            {
              id: 'opt-s14-stego-arcana',
              label: '[Arcana / Performance] Conjure a shimmering mirage of fragrant golden ferns along the safe western pasture to lure the panicked beasts smoothly off the bridge!',
              skill: 'arcana',
              dc: 31,
              setsFlag: 's14_stampede_rescued',
              concludesConversation: true,
              outcomes: {
                success:
                  'The herd swings smoothly left after the sweet illusory scent—stopping calmly in the wide pasture without a single scratch!',
                failure:
                  'The matriarch snorts suspiciously at the illusion, yet the brief hesitation buys Talia enough seconds to close the bridge gate safely!',
              },
            },
            {
              id: 'opt-s14-stego-seek-cause',
              label: '[Secret Perception / Survival] Listen closely to the distant ground-tremor that panicked the herd—identify what is marching through the Howling Canopy!',
              skill: 'survival',
              dc: 31,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's14_siege_spires_heard',
              outcomes: {
                criticalSuccess:
                  'That isn’t an earthquake—that is the rhythmic drag of Gargantuan stone **Living Sun-Spires** rolling across the forest floor! Wakena’s army is less than a day away!',
                success:
                  'Heavy siege engines and marching iron boots are shaking the jungle miles west—trouble is nearly at the Golden Tangle!',
                failure:
                  'Only a faint sub-audible thrum vibrates in your boots, fading beneath the dinosaurs’ bellows.',
              },
            },
          ],
        },
      },
    },

    // ── 4. THE NEMESIS WELL VISION & BRASS WAR-HORNS ───────────────────────
    's14-nemesis-well-scene': {
      id: 's14-nemesis-well-scene',
      type: 'conversation',
      title: 'The Nemesis Well: Blue-Green Premonition & War-Horns at Dusk',
      location: 'Osibura · Central Stone Well Plaza',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
      introNarration:
        'As sunset gilds Osibura’s spires, you gather beside **Oracle Umanja** and **Elder Dimari** around the ancient **Nemesis Well**. Without warning, the clear water turns pitch-black—and a freezing plume of **blue-green abyssal smoke** roars skyward! Visions flash through every mind: blinding golden spears shattering Osibura’s outer wall... a colossal fiery child-king blazing above the central fountain... and far deeper behind the smoke, a terrifying insectoid shadow stirring beyond a distant **Crimson Gate**!',
      startTurnId: 'turn-s14-well-1',
      returnNodeId: 's14-debrief',
      nextNodeId: 's14-debrief',
      turns: {
        'turn-s14-well-1': {
          id: 'turn-s14-well-1',
          speakerName: 'Oracle Umanja & Elder Dimari',
          speakerRole: 'Guardians of the Golden City',
          text: 'Before the freezing smoke even fades, a real sound shatters the evening birdsong—THREE LONG BLASTS OF MZALAN BRASS WAR-HORNS echoing straight through the Howling Canopy! Oracle Umanja grips her golden staff: *"The vision wasn’t distant—Wakena’s army is at the Golden Tangle NOW!"*',
          options: [
            {
              id: 'opt-s14-well-occultism',
              label: '[Secret Occultism / Religion] Hold steady inside the freezing blue-green smoke to memorize the deeper cosmic threat lurking beyond Book 4!',
              skill: 'occultism',
              dc: 32,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's14_nemesis_well_vision',
              outcomes: {
                criticalSuccess:
                  'You pierce the abyssal mist cleanly: Wakena’s siege is the immediate crisis—but the ancient insectoid sovereign stirring in the deep vision is the true enemy Osibura and the First Sun-Mage prepared against across centuries! Elder Dimari nods gravely: *"Survive tonight, and I will tell you EVERYTHING at Sunbough!"*',
                success:
                  'You anchor your mind against the freezing dread, capturing clear tactical images of Mzala’s Sun-Spires and the central fountain showdown!',
                failure:
                  'Frost bites your fingertips as the vision collapses into blinding sparks—leaving only the roar of approaching war-horns!',
              },
            },
            {
              id: 'opt-s14-well-rally',
              label: '[Diplomacy] Rally Osibura’s plaza immediately—vow that Sunbough’s Lore-Speakers will hold the gates while Dimari and Umanja weave their defense!',
              skill: 'diplomacy',
              dc: 31,
              setsFlag: 's14_nemesis_well_vision',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Cheers sweep away panic across the entire Golden City! Twice-Honored Spirits ignite along every rooftop terrace, pledging seventh-rank lightning wards to back your frontline!',
                success:
                  'Osibura’s citizens swiftly shepherd children and stegosauruses into the inner vaults as Elder Dimari begins the ancient Mass Memory-Wipe Ritual!',
                failure:
                  'Your steady presence steadies the plaza as golden armor chimes along the ramparts!',
              },
            },
            {
              id: 'opt-s14-well-strategy',
              label: '[Society / Warfare] Call out every Mzalan tactic you learned in Session 12—Workana’s spear formations, Living Sun-Spires, and Wakena’s pride!',
              skill: 'society',
              dc: 31,
              setsFlag: 's14_nemesis_well_vision',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your firsthand Mzala intelligence lets Umanja and Dimari position defensive barricades across all four siege avenues before Wave 1 hits!',
                failure:
                  'You rush straight for the outer banyan root-net as the first golden standards crest the ridge!',
              },
            },
            {
              id: 'opt-s14-well-eclipse-prayer',
              label: '[Religion] Glance skyward and whisper a quiet prayer to freed Dajerma—hoping the Sun-Mother of Eclipses watches over Osibura tonight!',
              skill: 'religion',
              dc: 30,
              setsFlag: 's14_nemesis_well_vision',
              concludesConversation: true,
              outcomes: {
                success:
                  'High above the jungle canopy, a faint silver crescent ring shimmers around the setting sun—Dajerma has NOT forgotten your cohort!',
                failure:
                  'Red sunset clouds gather overhead as the war-horns sound closer and closer!',
              },
            },
          ],
        },
      },
    },

    // ── 5. SESSION 14 DEBRIEF (LEVEL 14 -> SIEGE LAUNCH) ───────────────────
    's14-debrief': {
      id: 's14-debrief',
      type: 'debrief',
      title: 'Session 14 Complete — The Golden City Awaits the Siege!',
      location: 'Osibura · Inner Banyan Gate & Outer Golden Wall',
      xpAward: 500,
      // 2800 gp for the party of four.
      goldAwardPerPc: 700,
      reputationAward: 5,
      factionAffected: 'Grand Archive',
      setsFlag: 's14_nemesis_well_vision',
      baseSummary:
        'You crossed the **Howling Canopy**, met the four-armed **Canopy Brawlers**, survived the **Dread-Vine Stalkers** and **Gold Defenders**, forged deep kinship with **Oracle Umanja** and 50-foot **Elder Dimari**, redeemed favors at the **Bazaar of Favors**, calmed the **Stegosaurus Stampede**, and pierced the freezing blue-green premonition of the **Nemesis Well**.\n\nNow brass war-horns split the canopy: **Sol-King Wakena’s** army has reached the Golden Tangle! Hold the line across five escalating battles in **Session 15: *Siege of the Golden City***!',
      chronicleSummary:
        'Completed Session 14 (The Golden City of Osibura): crossed the Howling Canopy & Golden Tangle, resolved the Canopy Brawler challenge and Gold Defender trials, allied with Oracle Umanja and Elder Dimari, explored Osibura’s Bazaar of Favors, calmed the Stegosaurus Stampede, and witnessed the Nemesis Well vision as Mzala’s siege horns sounded.',
      nextArcTeaser:
        'Next in Chapter 15 (Siege of the Golden City): Wakena’s armies are marching on Osibura, and the city needs time to finish its great ritual.',
    },
  },
};
