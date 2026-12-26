import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK3_ENCOUNTER_MAP } from './encountersBook3';
import { SUNBOUGH_BOOK3_MAPS } from './maps';

/**
 * Book 3, Chapter 3: Prison of the Vacant Eye (Levels 10 -> 11).
 * Session 10 of Canopy of a Thousand Voices ("Howl of the Endless Tempest").
 *
 * Covers:
 * - Reconnaissance & 4 Infiltration Approaches into the skull-shaped cyclops mountain
 *   (Eye Ledge bluffable stairs, Tooth-Moat boulders to Frog Pen, Secret rock-door,
 *   Underwater Flooded Cave)
 * - Upper Level Hub (C1-C11, 30x20): Eye Ledge bluff bypass vs Brutes, Squalid Cell C5
 *   prisoner trust-building, Catfolk Warden Yonsa's poetry & disguise confrontation
 *   (with transfer roster revealing Kolnaka is in Julara!), and Circular Shrine C7's
 *   Unhinged Cult Priest captive-ruse
 * - Lower Level Hub (C12-C18, 36x24): Riding Frog Pen taming for the 40-mile road,
 *   Halbrix Far-Sight's flagship scholarly reform pact (full peaceful bypass unlocking
 *   Vacant Eye Observatory Practical Research!), Great Cyclops Excavation Hall (freeing
 *   Iboka & Kituva laborers), Chasm-Stalker Grotto, and Flooded Cells rescuing white-spotted
 *   gnoll prognosticator Nourishing Gull ("Gully")
 */
export const SUNBOUGH_SESSION_10_VACANT_EYE: SessionModule = {
  id: 'sunbough-s10-vacant-eye',
  schemaVersion: 2,
  sessionNumber: 10,
  title: 'Prison of the Vacant Eye',
  subtitle: 'Book 3, Chapter 3 · Skull Mountain, Warden Yonsa & Halbrix Far-Sight',
  golarionRegion: 'Prison of the Vacant Eye · Coastal Crags',
  levelRange: { min: 10, max: 11 },
  advancementXp: 1000,
  downtimeDays: 1,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Halbrix Far-Sight (Conditional Pact) & Nourishing Gull ("Gully")',
  summary:
    'Choose one of four distinct infiltration routes into the storm-carved cyclops skull mountain, navigate Warden Yonsa’s upper jailhouse and an unhinged shrine priest’s deadly ruse, tame giant riding frogs below, win a historic scholarly reform bargain with past-seeing cyclops historian Halbrix Far-Sight, and rescue both Iboka and prophetic gnoll Gully before racing forty miles north toward Julara!',
  continuityNotes:
    'Honors your Session 8 Iboka choice and Session 9 straggler intelligence. Rescuing Gully dramatically lowers Imara Hearthstone’s persuasion DC in Session 11, securing riding frogs accelerates the storm march to Julara, and reforming Halbrix unlocks the Vacant Eye Observatory Practical Research site.',
  foreshadowingSeeds: [
    {
      id: 'seed-b3-julara-transfer-roster',
      title: 'Prisoner Transfer Ledger to Julara',
      hintText:
        'Warden Yonsa’s roster proves Kolnaka and five named Kituva elders were marched forty miles north to Julara’s Smuggler Caves for a seventy-two-hour shadow ritual!',
      originSession: 10,
      status: 'seeded',
      triggerFlag: 's10_julara_roster_found',
    },
    {
      id: 'seed-b3-gully-sketches',
      title: 'Gully’s Charcoal Sketch of Julara’s Cliff-Town',
      hintText:
        'White-spotted gnoll prognosticator Gully maps Julara’s three cliff wards, whispers that Imara Hearthstone at the Alehouse still longs for rebellion, and warns of a twelve-hour sacrificial pulse beneath the cellar.',
      originSession: 10,
      status: 'seeded',
      triggerFlag: 's10_gully_rescued',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s10-halbrix-scholar',
      question:
        'Halbrix Far-Sight sold her conscience to ruthless cultists just to keep studying ancient star-slates—yet chose to reform when fellow scholars offered her a legitimate bridge to Sunbough. Where is the line between desperate compromise and unforgivable complicity?',
      requiresFlag: 's10_halbrix_reformed',
      priority: 15,
      dmNote: 'Celebrates the flagship scholarly reform climax with Halbrix Far-Sight.',
    },
    {
      id: 'refl-s10-gully-hope',
      question:
        'Locked waist-deep in tidal dark water, Gully still drew charcoal star-maps and traded jokes to keep her fellow prisoners sane. What kind of courage holds steady when swords have been taken away?',
      requiresFlag: 's10_gully_rescued',
      priority: 13,
      dmNote: 'Highlights rescuing Nourishing Gull from the Flooded Cells.',
    },
    {
      id: 'refl-s10-infiltration-choice',
      question:
        'Choosing how to enter the Vacant Eye shaped every room afterward. Did your cohort lean on stealth, disguise, empathy, or bold frontal momentum inside the skull-crag?',
      priority: 10,
      dmNote: 'Reflects the four-approach heist design of Chapter 3.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's10-eye-ledge-parley',
      defaultTargetId: 's10-eye-ledge-combat',
      targetNodeId: 's10-upper-hub',
      requiresFlag: 's10_eye_ledge_bluffed',
      label: 'Bluff Past the Eye Ledge Brutes Using the Squall Passphrase & Cult Disguise (Full 80 XP Bypass)',
      xpReward: 80,
    },
    {
      fromNodeId: 's10-halbrix-parley',
      defaultTargetId: 's10-halbrix-combat',
      targetNodeId: 's10-lower-hub',
      requiresFlag: 's10_halbrix_reformed',
      label: 'Forge a Scholarly Reform Pact with Halbrix Far-Sight to Release All Captives & Open the Observatory (Full 120 XP Climax Bypass)',
      xpReward: 120,
    },
  ],
  startNodeId: 's10-approach-recon',
  nodes: {
    // ── 1. RECONNAISSANCE & 4 INFILTRATION ROUTES ──────────────────────────
    's10-approach-recon': {
      id: 's10-approach-recon',
      type: 'hub',
      title: 'The Skull-Crag: Four Ways Into the Vacant Eye',
      location: 'Storm-Swept Cliff Overlook · Prison of the Vacant Eye',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
      restAvailability: 'short_only',
      maxShortRests: 1,
      narration:
        'Rising straight from churning sea-spray looms a jagged basalt cliff sculpted by the forgotten **First-Eye Empire** into a colossal one-eyed skull! High above, lantern light glows across the curved **Eye Ledge (C1)** where masked guards watch the stone stairs. Below along the tidal surge sit jagged **tooth-shaped boulders** leading straight into a flooded **Giant Riding Frog Pen (C12)**, a hairline **secret cliff-door** tucked behind hanging ferns, and a swirling **underwater cave mouth** feeding the lower sea-cells. Pick your infiltration approach!',
      maxTimeSegments: 1,
      minTimeSegmentsRequired: 0,
      segmentMinutes: 15,
      climaxNodeId: 's10-eye-ledge-parley',
      climaxLabel: 'Route 1 · Eye Ledge Stairs (C1) — Bluff or Storm the Frontal Entry!',
      leads: [
        {
          id: 'lead-s10-route-tooth-moat',
          title: 'Route 2 · Tooth-Moat Boulders → Giant Riding Frog Pen (C12)',
          location: 'Tidal Tooth-Moat (Lower Entry)',
          category: 'Investigation',
          description: 'Leap across wet tidal tooth-boulders directly into the Lower Level Giant Riding Frog Pen unseen!',
          targetNodeId: 's10-frog-pen',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-route-secret-door',
          title: 'Route 3 · Secret Mountainside Door → Lower Observatory Corridor',
          location: 'Southwest Cliff Ferns (Secret Entry)',
          category: 'Investigation',
          description: 'Spot and pry open the balanced First-Eye surveyor hatch opening straight into the Lower Level!',
          targetNodeId: 's10-lower-hub',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-route-underwater',
          title: 'Route 4 · Flooded Sea-Cave → Flooded Cells & Gully (C18)',
          location: 'Turquoise Sea-Cave (Underwater Entry)',
          category: 'Investigation',
          description: 'Dive beneath the turquoise surge to surface directly beside white-spotted gnoll prognosticator Gully!',
          targetNodeId: 's10-flooded-cells-gully',
          timeCostSegments: 1,
        },
      ],
    },

    // ── 2. EYE LEDGE PARLEY (BLUFF BYPASS VS COMBAT) ───────────────────────
    's10-eye-ledge-parley': {
      id: 's10-eye-ledge-parley',
      type: 'conversation',
      title: 'Eye Ledge (C1): Mess Hall Brutes & Disguise Test',
      location: 'Vacant Eye Upper Level · Eye Ledge (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
      introNarration:
        'Three scarred **Knights of the Squall Enforcers** lean on jagged halberds across the curved **Eye Ledge (C1)** while a keen-eyed **Mess Hall Spotter** peers from behind the twin oak dining tables inside (C2). One brute narrows his eyes at your rain-soaked cloaks.',
      startTurnId: 'turn-s10-ledge-1',
      returnNodeId: 's10-eye-ledge-combat',
      nextNodeId: 's10-eye-ledge-combat',
      turns: {
        'turn-s10-ledge-1': {
          id: 'turn-s10-ledge-1',
          speakerName: 'Eye Ledge Brute Captain',
          speakerRole: 'Knights of the Squall Sentry',
          text: '"Hold up there! Warden Yonsa didn’t schedule a late shift from the orchard—give the password and show your ink-brand, or start explaining why we shouldn’t toss you off the Eye!"',
          options: [
            {
              id: 'opt-s10-ledge-bluff-pass',
              label: '[Deception · Passphrase] Bark "Four shadows drink the storm!" and demand an immediate audience with Warden Yonsa over missing orchard barrels!',
              skill: 'deception',
              dc: 25,
              setsFlag: 's10_eye_ledge_bluffed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The brute straightens up sheepishly and waves you past the mess tables: "Right away, sergeants—Yonsa’s brooding over her verse-book in C6 as usual!" (Full 80 XP Peaceful Bypass!)',
                success:
                  'Your brisk authority convinces the weary sentries; they step aside into the kitchen while you gain free run of the upper hall! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'The spotter inside C2 yells "Wait—those are Sunbough boots!" Steel rings across the wet stone!',
              },
            },
            {
              id: 'opt-s10-ledge-intimidate',
              label: '[Intimidation] Step forward claiming Ajban Kimora sent you to audit slack sentries—and threaten to report them to Halbrix Far-Sight!',
              skill: 'intimidation',
              dc: 26,
              setsFlag: 's10_eye_ledge_bluffed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Mentioning Ajban’s wrath makes all three brutes pale instantly; they scramble to open the mess hall doors! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'The captain sneers—"Ajban never sends clean-booted scholars!"—and lowers his halberd!',
              },
            },
            {
              id: 'opt-s10-ledge-sense',
              label: '[Sense Motive] Check how alert the Mess Hall Spotter is and where the nearest alarm bell hangs.',
              dc: 24,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              outcomes: {
                success:
                  'No alarm bell hangs here—only a swinging iron gong inside C2 that the spotter would need a full Stride to reach. Keep him away from the tables if steel flies!',
                failure:
                  'Rain drips loudly from the curved stone brow above, drowning out whispers inside the mess hall.',
              },
            },
            {
              id: 'opt-s10-ledge-attack',
              label: 'Drop the ruse and sweep the Eye Ledge guards cleanly before they can shout downstairs!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Thunder cracks as you surge across the curved stone ledge!',
              },
            },
          ],
        },
      },
    },

    's10-eye-ledge-combat': {
      id: 's10-eye-ledge-combat',
      type: 'combat',
      victoryFlag: 's10_eye_ledge_combat_won',
      title: 'Upper Level Entry: Eye Ledge Brutes & Mess Hall',
      location: 'Vacant Eye Upper Level (C1–C2, 30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.vacantEyeLedgeBrutes),
      allowPostCombatRecovery: true,
      nextNodeId: 's10-mess-hall-combat',
    },
    's10-mess-hall-combat': {
      id: 's10-mess-hall-combat',
      type: 'combat',
      title: 'The Mess Hall',
      location: 'Vacant Eye Upper Level (C1–C2, 30×20)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.vacantEyeMessHall),
      victoryFlag: 's10_mess_hall_won',
      victoryNarration:
        'Neither jailer runs. Judging by the notices on the wall, you can see why nobody wants to disappoint Warden Yonsa.',
      allowPostCombatRecovery: true,
      nextNodeId: 's10-kitchen-combat',
    },
    's10-kitchen-combat': {
      id: 's10-kitchen-combat',
      type: 'combat',
      title: 'The Kitchen',
      location: 'Vacant Eye Upper Level (C1–C2, 30×20)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.vacantEyeKitchen),
      victoryFlag: 's10_kitchen_won',
      victoryNarration:
        'The kitchen is yours, along with a great many unwashed pots.',
      allowPostCombatRecovery: true,
      nextNodeId: 's10-upper-hub',
    },

    // ── 3. UPPER LEVEL HUB (C1-C11, 30×20) ─────────────────────────────────
    's10-upper-hub': {
      id: 's10-upper-hub',
      type: 'hub',
      title: 'Vacant Eye Upper Level (C1–C11)',
      location: 'Prison of the Vacant Eye · Upper Gallery (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
      restAvailability: 'short_only',
      maxShortRests: 2,
      narration:
        'Torchlit corridors branch east and west from the twin-table Mess Hall (C2). Whispers stir behind the iron grille of **Squalid Cell C5**; brooding metered verse drifts from **Warden Yonsa’s Quarters (C6)**; tearful sobbing echoes strangely from the **Circular Star-Mosaic Shrine (C7)**; and worn stone steps spiral down to the **Lower Level (C12–C18)**.',
      maxTimeSegments: 3,
      minTimeSegmentsRequired: 1,
      segmentMinutes: 20,
      climaxNodeId: 's10-lower-hub',
      climaxLabel: 'Descend the Spiral Stairs → Explore the Lower Level (C12–C18)',
      leads: [
        {
          id: 'lead-s10-cell-c5',
          title: 'Squalid Cell (C5) · Earn the Frightened Kituva Captives’ Trust',
          location: 'Upper Level Northwest Cell (C5)',
          category: 'Conversation',
          description: 'Unlock the northwest cell and reassure the bruised villagers wary of cult tricks.',
          targetNodeId: 's10-squalid-cell',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-yonsa',
          title: 'Warden Yonsa’s Suite (C6) · Confront the Poetry-Writing Catfolk Warden',
          location: 'Upper Level Warden Quarters (C6)',
          category: 'Optional Combat',
          description: 'Recover Yonsa’s prisoner transfer roster—and watch for her sly fake-surrender escape!',
          targetNodeId: 's10-yonsa-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-shrine',
          title: 'Circular Shrine (C7) · Investigate the Weeping "Captive" Beneath the Star-Dome',
          location: 'Upper Level Circular Shrine (C7)',
          category: 'Optional Combat',
          description: 'Approach carefully—the Four-Faced Shadow’s unhinged priest waits with a treacherous ruse!',
          targetNodeId: 's10-bunkroom-combat',
          timeCostSegments: 1,
        },
      ],
    },

    // Squalid Cell C5
    's10-squalid-cell': {
      id: 's10-squalid-cell',
      type: 'conversation',
      title: 'Squalid Cell (C5): Winning the Captives’ Trust',
      location: 'Vacant Eye Upper Level · Cell C5 (30×20)',
      introNarration:
        'Four exhausted Kituva villagers press against the far wall of the damp cell—flinching when your torchlight hits the bars because **Warden Yonsa** loves sending disguised cultists to trick prisoners into naming escapees.',
      startTurnId: 'turn-s10-c5-1',
      returnNodeId: 's10-upper-hub',
      nextNodeId: 's10-upper-hub',
      turns: {
        'turn-s10-c5-1': {
          id: 'turn-s10-c5-1',
          speakerName: 'Kituva Weaver Talia',
          speakerRole: 'Captive Villager (C5)',
          text: '"Stay back! Last night that grinning catfolk warden sent a spy in villager rags to trick poor Bram! How do we know you aren’t more of Ajban’s masks?"',
          options: [
            {
              id: 'opt-s10-c5-sunbough-proof',
              label: '[Diplomacy / Continuity] Hold up your Sunbough spirit masks, mention Kolnaka’s red-silt stilt-repairs, and share fresh water!',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's10_c5_captives_freed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Talia sobs with relief and grabs your sleeves: "The Red-Silt teachers! Listen—Yonsa already marched Kolnaka and five others north to Julara, Iboka is chained downstairs in the giant rubble hall, and a weird spotted gnoll in the flooded cave knows Julara’s streets by heart!"',
                failure:
                  'They remain shaky until you unlock the iron chain and hand them your spare rations—then whisper gratefully about Iboka downstairs and Kolnaka’s march north.',
              },
            },
            {
              id: 'opt-s10-c5-medicine',
              label: '[Medicine] Tend their bruised wrists gently first without demanding a single answer until they feel safe.',
              skill: 'medicine',
              dc: 24,
              setsFlag: 's10_c5_captives_freed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Kindness breaks their fear completely; they share every detail of the lower floor’s giant cyclops and promise to shelter safely until you clear the exit!',
                failure:
                  'Your gentle bandages calm their trembling as they gratefully point out the secret stairwell guard rotation.',
              },
            },
            {
              id: 'opt-s10-c5-unlock',
              label: 'Pick the cell lock cleanly, hand over warm cloaks, and guide them into a secure alcove while you finish clearing the prison.',
              setsFlag: 's10_c5_captives_freed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Four more Kituva neighbors are freed from chains and tucked safely out of harm’s way!',
              },
            },
            {
              id: 'opt-s10-c5-ask-guards',
              label: '[Investigation / Stealth] Ask Talia quietly about the upper-level guard patrols, secret doors, and Warden Yonsa’s habits.',
              skill: 'society',
              dc: 24,
              stayOnTurn: true,
              outcomes: {
                success:
                  '"Yonsa locks herself in the crimson room (C6) writing poems whenever the rain drums loud—and NEVER trust the sobbing woman in the round star-shrine (C7), she’s one of Ajban’s poison-priests!"',
                failure:
                  'Talia whispers nervously that Yonsa’s quarters sit just down the hall to the east.',
              },
            },
          ],
        },
      },
    },

    // Warden Yonsa Suite C6
    's10-yonsa-parley': {
      id: 's10-yonsa-parley',
      type: 'conversation',
      title: 'Warden Yonsa’s Quarters (C6): Poetry & Sharp Claws',
      location: 'Vacant Eye Upper Level · Area C6 (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
      introNarration:
        'Seated beside a scarlet-draped canopy bed, sleek catfolk duelist **Warden Yonsa** dips a crow-quill into crimson ink, muttering dark verses over a bound **Prisoner Transfer Roster**. Two armored mancatcher jailers stand motionless at her desk corners. The instant your shadow crosses the doorway, her amber eyes slice straight through any disguise!',
      startTurnId: 'turn-s10-yonsa-1',
      returnNodeId: 's10-yonsa-combat',
      nextNodeId: 's10-yonsa-combat',
      turns: {
        'turn-s10-yonsa-1': {
          id: 'turn-s10-yonsa-1',
          speakerName: 'Warden Yonsa',
          speakerRole: 'Catfolk Prison Warden · Knights of the Squall',
          text: '"Hmph. Sloppy footfalls, clean Kafira soap, and not a single drop of Julara brine on your hems. Sunbough Lore-Speakers, I presume? Pity—I was just finishing a sonnet about drowned scholars."',
          options: [
            {
              id: 'opt-s10-yonsa-sense',
              label: '[Sense Motive] Study Yonsa’s escape angles and demeanor—is she truly loyal to Ajban, or merely a mercenary poet?',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's10_yonsa_read',
              outcomes: {
                criticalSuccess:
                  'Pure self-preservation! She hates Halbrix’s dusty ruins and ALREADY packed a travel-bag under her bed—if wounded badly in battle, she will feign helpless surrender just to bolt out the door toward Julara!',
                success:
                  'She cares far more for her own hide and coin than for the Four-Faced Shadow—watch closely if she suddenly drops her blade and begs mercy!',
                failure:
                  'Her poised feline grin reveals only keen enjoyment of a coming duel.',
              },
            },
            {
              id: 'opt-s10-yonsa-poetry',
              label: '[Performance / Diplomacy] Critique her iambic meter dryly and offer her clean surrender before blood ruins her velvet sheets!',
              skill: 'performance',
              dc: 26,
              stayOnTurn: true,
              outcomes: {
                success:
                  'Her whiskers bristle with wounded vanity—"How DARE a river-school pedant insult my meter!"—distracting her badly on the opening beat of combat!',
                failure:
                  'She laughs coldly and snaps her fingers toward her mancatcher jailers!',
              },
            },
            {
              id: 'opt-s10-yonsa-demand-roster',
              label: 'Demand the Prisoner Transfer Roster and Kolnaka’s whereabouts—and strike before her jailers close the doorway!',
              tone: 'Bold',
              setsFlag: 's10_julara_roster_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Yonsa vaults lightly atop her writing desk with twin curved blades flashing!',
              },
            },
            {
              id: 'opt-s10-yonsa-parley-bribe',
              label: '[Diplomacy / Deception] Offer Yonsa safe passage out of the Drowned Reaches if she hands over the Julara roster and walks away right now.',
              skill: 'diplomacy',
              dc: 27,
              stayOnTurn: true,
              outcomes: {
                success:
                  'Her claws twitch toward the ledger for half a heartbeat before pride wins: "Tempting, scholar—but Ajban pays better than Kafira’s teachers!" At least she lets slip that Ajban’s headquarters lies beneath Julara’s Alehouse!',
                failure:
                  'She purrs with amusement: "Never bargain with a cat while holding a mouse’s purse."',
              },
            },
          ],
        },
      },
    },

    's10-yonsa-combat': {
      id: 's10-yonsa-combat',
      type: 'combat',
      victoryFlag: 's10_yonsa_combat_won',
      title: 'Upper Level: Warden Yonsa & Mancatcher Jailers',
      location: 'Vacant Eye Upper Level (C6, 30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.wardenYonsaSuite),
      allowPostCombatRecovery: true,
      nextNodeId: 's10-yonsa-roster',
    },

    's10-yonsa-roster': {
      id: 's10-yonsa-roster',
      type: 'conversation',
      title: 'Warden Yonsa’s Prisoner Transfer Roster',
      location: 'Vacant Eye Upper Level · Area C6',
      introNarration:
        'Atop Yonsa’s ink-stained desk lies the **Prisoner Transfer Roster**, stamped with **Ajban Kimora’s** black four-faced seal. The latest entry makes your stomach drop: **Kolnaka** and five other Kituva craftspeople were shipped **forty miles north to Julara’s Smuggler Caves** for a looming seventy-two-hour sacrifice ritual!',
      startTurnId: 'turn-s10-rost-1',
      returnNodeId: 's10-upper-hub',
      nextNodeId: 's10-upper-hub',
      turns: {
        'turn-s10-rost-1': {
          id: 'turn-s10-rost-1',
          speakerName: 'Captured Transfer Ledger',
          speakerRole: 'Critical Intelligence',
          text: 'Warden Yonsa—if still conscious—bats her eyes innocently from the floor, promising to "quietly reform" if you loosen her wrist-cords. How do you wrap up her quarters?',
          options: [
            {
              id: 'opt-s10-rost-bind-tight',
              label: '[Thievery / Vigilance] See straight through her fake surrender, double-knot her cuffs, and secure the Julara Transfer Roster!',
              setsFlag: 's10_julara_roster_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Yonsa hisses in exasperation as your iron-tight knots foil her getaway—she won’t be warning Ajban Kimora ahead of you!',
              },
            },
            {
              id: 'opt-s10-rost-interrogate',
              label: '[Intimidation / Diplomacy] Question Yonsa on how to reach Julara fastest through the monsoon storm.',
              skill: 'intimidation',
              dc: 25,
              setsFlag: 's10_julara_roster_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'She sneers: "Good luck marching forty miles through knee-deep mud on foot—unless you actually tame Halbrix’s **Giant Riding Frogs** down in Area C12!"',
                failure:
                  'She stays tight-lipped, yet her ledger already lists the Julara Alehouse cellar as Ajban’s front.',
              },
            },
            {
              id: 'opt-s10-rost-pack',
              label: 'Pocket the Julara Transfer Roster and her upper keyring, and return to the upper gallery.',
              setsFlag: 's10_julara_roster_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Armed with hard proof of Kolnaka’s destination, you step back into the torchlit hall.',
              },
            },
            {
              id: 'opt-s10-rost-search-desk',
              label: '[Perception / Seek] Check the false drawer beneath Yonsa’s crimson inkwell for cipher keys or notes from Ajban Kimora.',
              dc: 25,
              isSecret: true,
              checkAction: 'seek',
              setsFlag: 's10_julara_roster_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Jackpot! Beneath the false bottom lies a black-wax seal from Ajban Kimora AND a sketch of Julara’s Alehouse storeroom trapdoor—pure gold for Session 11!',
                failure:
                  'You secure the Transfer Roster and upper keyring cleanly before stepping back into the corridor.',
              },
            },
          ],
        },
      },
    },

    // Circular Shrine C7: Unhinged Cult Priest Ruse
    's10-bunkroom-combat': {
      id: 's10-bunkroom-combat',
      type: 'combat',
      title: 'The East Bunk Room',
      location: 'Vacant Eye Upper Level · East Bunk Room (C10)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.vacantEyeBunkroom),
      victoryFlag: 's10_bunkroom_won',
      victoryNarration:
        'The last Knight throws down a trident and runs for the stairs. From the shrine across the hall comes the sound of somebody weeping, rather loudly.',
      allowPostCombatRecovery: true,
      nextNodeId: 's10-shrine-parley',
    },

    's10-shrine-parley': {
      id: 's10-shrine-parley',
      type: 'conversation',
      title: 'Circular Shrine (C7): The Unhinged Priest’s Captive Ruse',
      location: 'Vacant Eye Upper Level · Star-Mosaic Dome (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
      introNarration:
        'Beneath four carved pillars of the domed **Circular Shrine (C7)** kneels a woman in torn linen weeping piteously with a loose chain draped across her lap—while behind the far pillar lurks a huge, smitten **Squall Enforcer** clutching a heavy morningstar.',
      startTurnId: 'turn-s10-shr-1',
      returnNodeId: 's10-shrine-combat',
      nextNodeId: 's10-shrine-combat',
      turns: {
        'turn-s10-shr-1': {
          id: 'turn-s10-shr-1',
          speakerName: 'Weeping "Captive" (Four-Faced Cult Priest)',
          speakerRole: 'Deceptive Ambush in Area C7',
          text: '"Oh thank the heavens—rescuers!! Please, step right inside the pillars and unlock my collar before the cruel cultists come back!"',
          options: [
            {
              id: 'opt-s10-shr-sense',
              label: '[Sense Motive] Inspect the chain around her wrists and the shadows behind the northern pillars before taking a single step!',
              dc: 26,
              isSecret: true,
              checkAction: 'sense-motive',
              setsFlag: 's10_shrine_ruse_pierced',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Blatant trap! The chain isn’t even padlocked, she wears a hidden black-glass Four-Faced Shadow talisman beneath her collar, and her smitten brute is coiled right behind the east pillar! You strike first cleanly!',
                success:
                  'You spot the unlocked chain-links and the glinting morningstar behind the pillar just in time to spoil her ambush!',
                failure:
                  'As your boot crosses the star-mosaic, her sobbing twists into manic laughter and dark venom leaps from her fingertips!',
              },
            },
            {
              id: 'opt-s10-shr-religion',
              label: '[Recall Knowledge: Religion] Recognize the four-faced shadow iconography inlaid on the altar behind her.',
              skill: 'religion',
              dc: 25,
              isSecret: true,
              stayOnTurn: true,
              outcomes: {
                success:
                  'This is a shrine to the **Four-Faced Shadow** (patron of poison, murder, and deceit)—expect venom magic, shadow curses, and treacherous feints!',
                failure:
                  'The cold black-glass tiles radiating from the altar feel deeply sinister.',
              },
            },
            {
              id: 'opt-s10-shr-call-out',
              label: 'Order her to toss the loose chain aside and command the brute behind the pillar to step into the light!',
              tone: 'Vigilant',
              concludesConversation: true,
              outcomes: {
                success:
                  'Her weeping vanishes in an instant—"Spoilsports! Crush them, darling!"—as battle erupts beneath the dome!',
              },
            },
            {
              id: 'opt-s10-shr-bluff-back',
              label: '[Deception] Play along from outside the pillars and call loudly for "Warden Yonsa’s inspection detail" to rattle the hidden brute into revealing himself!',
              skill: 'deception',
              dc: 26,
              setsFlag: 's10_shrine_ruse_pierced',
              concludesConversation: true,
              outcomes: {
                success:
                  'The smitten brute peeks clumsily around the east pillar with a confused grunt—blowing their ambush wide open!',
                failure:
                  'The priest hisses furiously and drops the act immediately as shadows erupt around the altar!',
              },
            },
          ],
        },
      },
    },

    's10-shrine-combat': {
      id: 's10-shrine-combat',
      type: 'combat',
      victoryFlag: 's10_shrine_combat_won',
      title: 'Circular Shrine: Unhinged Cult Priest & Smitten Brute',
      location: 'Vacant Eye Upper Level (C7, 30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.shrineCultPriest),
      allowPostCombatRecovery: true,
      nextNodeId: 's10-upper-hub',
    },

    // ── 4. LOWER LEVEL HUB (C12-C18, 36×24) ────────────────────────────────
    's10-lower-hub': {
      id: 's10-lower-hub',
      type: 'hub',
      title: 'Vacant Eye Lower Level — Subterranean Observatory (C12–C18)',
      location: 'Prison of the Vacant Eye · Lower Caves (36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
      restAvailability: 'short_only',
      maxShortRests: 2,
      narration:
        'Sea-mist curls through the colossal subterranean halls carved beneath the skull mountain. Deep croaking echoes from the **Giant Riding Frog Pen (C12)**; warm lamp-glow spills across ancient star-slates in **Halbrix Far-Sight’s Sanctum (C13)**; heavy hammers thunder in the **Great Cyclops Excavation Hall (C15)** where captive laborers toil; pale legs scratch in the **Northwest Grotto (C16)**; and cheerful whistling rings out defiantly from the **Flooded Cells (C17–C18)**!',
      maxTimeSegments: 6,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 20,
      climaxNodeId: 's10-debrief',
      climaxLabel: 'Complete the Vacant Eye Rescue → Ride 40 Miles North Toward Julara!',
      leads: [
        {
          id: 'lead-s10-frog-pen',
          title: 'Tooth-Moat Frog Pen (C12) · Tame the Giant Riding Frogs',
          location: 'Lower Level Frog Pen (C12)',
          category: 'Investigation',
          description: 'Befriend the amphibious mounts so your cohort can reach Julara in half the time.',
          targetNodeId: 's10-frog-pen',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-halbrix',
          title: 'Astronomical Sanctum (C13) · Parley with Cyclops Historian Halbrix Far-Sight',
          location: 'Lower Level Sanctum (C13)',
          category: 'Conversation',
          description: 'Appeal to Halbrix’s scholarly hunger to broker a peaceful reform pact—or battle her Bone-Eye Construct!',
          targetNodeId: 's10-halbrix-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-excavation',
          title: 'Excavation Hall (C15) · Defeat Great Cyclops & Rescue Iboka + Laborers',
          location: 'Lower Level Excavation Hall (C15)',
          category: 'Optional Combat',
          description: 'Shatter the giant slave-overseers while Iboka calls out tactical angles from the chains!',
          targetNodeId: 's10-slabs-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-grotto',
          title: 'Northwest Grotto (C16) · Clear the Pale Chasm-Stalker',
          location: 'Lower Level Northwest Grotto (C16)',
          category: 'Optional Combat',
          description: 'Hunt the spider-limbed predator skittering down the spiral scree steps.',
          targetNodeId: 's10-grotto-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-gully',
          title: 'Flooded Cells (C17–C18) · Rescue Nourishing Gull ("Gully")',
          location: 'Lower Level Tidal Sea-Cells (C17–C18)',
          category: 'Conversation',
          description: 'Free the bright-spirited gnoll oracle who maps Julara’s cliff-town and Imara Hearthstone’s alehouse!',
          targetNodeId: 's10-flooded-cells-gully',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s10-back-upper',
          title: 'Climb Spiral Stairs → Return to Upper Level Gallery (C1–C11)',
          location: 'Vacant Eye Upper Gallery',
          category: 'Investigation',
          description: 'Revisit Warden Yonsa’s suite, Squalid Cell C5, or the Circular Shrine.',
          targetNodeId: 's10-upper-hub',
          timeCostSegments: 1,
        },
      ],
    },

    // Area C12: Giant Riding Frog Pen
    's10-frog-pen': {
      id: 's10-frog-pen',
      type: 'conversation',
      title: 'Tooth-Moat Basin (C12): Taming the Giant Riding Frogs',
      location: 'Vacant Eye Lower Level · Riding Frog Pen (36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
      introNarration:
        'Four sleek, turquoise-mottled **Giant Riding Frogs**—each the size of a sturdy warhorse and fitted with brass-buckled rain-saddles—blink golden eyes at you from the turquoise moat basin (C12). With forty miles of flooded coastal trail separating this crag from Julara, these mounts could save countless lives on the Sacrifice Clock!',
      startTurnId: 'turn-s10-frog-1',
      returnNodeId: 's10-lower-hub',
      nextNodeId: 's10-lower-hub',
      turns: {
        'turn-s10-frog-1': {
          id: 'turn-s10-frog-1',
          speakerName: 'Tethered Giant Riding Frogs',
          speakerRole: 'Amphibious Storm Mounts',
          text: 'The lead bullfrog puffs its throat-sac curiously, nudging an empty wooden cricket-bucket toward your boots.',
          options: [
            {
              id: 'opt-s10-frog-nature',
              label: '[Nature / Handle Animal] Feed them dried salt-beetles from the dock crate, scratch behind their ear-drums, and fit the harnesses gently!',
              skill: 'nature',
              dc: 24,
              setsFlag: 's10_riding_frogs_secured',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'All four frogs chirp happily and kneel like trained steeds! Riding them north will cut your forty-mile storm journey to Julara in half—giving you precious extra breathing room before the Sacrifice Clock!',
                success:
                  'The giant amphibians bond swiftly with your cohort and wait ready at the tooth-moat exit whenever you are prepared to ride north!',
                failure:
                  'One frog playfully splashes your cloak before calming down; with a little extra dried fish they agree to carry you cleanly.',
              },
            },
            {
              id: 'opt-s10-frog-athletics',
              label: '[Athletics / Ride Check] Test the waterproof saddle straps and practice leaping smoothly across the wet flagstones.',
              skill: 'athletics',
              dc: 24,
              setsFlag: 's10_riding_frogs_secured',
              concludesConversation: true,
              outcomes: {
                success:
                  'You master the frogs’ powerful bounding rhythm in minutes—no coastal floodwater will slow your cohort now!',
                failure:
                  'A bouncy test hop nearly dumps you into a barrel, yet the frogs clearly enjoy the game and settle calmly into harness.',
              },
            },
            {
              id: 'opt-s10-frog-unlatch',
              label: 'Unlatch their dock chains quietly so they are ready for a rapid getaway once all prisoners are freed.',
              setsFlag: 's10_riding_frogs_secured',
              concludesConversation: true,
              outcomes: {
                success:
                  'The four amphibious mounts bob happily at the waterline, ready for the storm road to Julara!',
              },
            },
            {
              id: 'opt-s10-frog-speak-animals',
              label: '[Primal / Occult Resonance] Sooth the frogs with calm Sunbough beast-chanting and inspect their saddles for hidden cult tracking charms.',
              skill: 'occultism',
              dc: 24,
              isSecret: true,
              setsFlag: 's10_riding_frogs_secured',
              concludesConversation: true,
              outcomes: {
                success:
                  'Zero tracking charms—just well-cared-for riding amphibians that immediately croon in response to your calm primal cadence!',
                failure:
                  'The harnesses look clean and sturdy, and the frogs settle eagerly at the dock.',
              },
            },
          ],
        },
      },
    },

    // Area C13: Halbrix Far-Sight Flagship Scholarly Reform Bargain
    's10-halbrix-parley': {
      id: 's10-halbrix-parley',
      type: 'conversation',
      title: 'Sanctum (C13): Cyclops Historian Halbrix Far-Sight',
      location: 'Vacant Eye Lower Level · Astronomical Study (36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
      introNarration:
        'Hunched over a towering basalt table covered in **First-Eye Empire** star-rubbings stands **Halbrix Far-Sight**—a scarred, silver-braided cyclops oracle wearing bronze lens-spectacles over her single luminous eye. Flanking her stands an eerie, floating **Bone-Eye Ritual Construct** humming with ancient ivory light. When she sees your braided Sunbough Lore-Speaker stoles, her grip on her ironwood staff hesitates.',
      startTurnId: 'turn-s10-halbrix-1',
      returnNodeId: 's10-halbrix-combat',
      nextNodeId: 's10-halbrix-combat',
      turns: {
        'turn-s10-halbrix-1': {
          id: 'turn-s10-halbrix-1',
          speakerName: 'Halbrix Far-Sight',
          speakerRole: 'Cyclops Historian-Oracle · Reluctant Jailer',
          text: '"Wait—Sunbough Collegium stoles? Here in my drowned observatory? My single eye sees centuries backward, scholars, yet even I did not foresee Kafira’s teachers knocking on my vault! State your business before my Bone-Eye guardian turns you to dust!"',
          options: [
            {
              id: 'opt-s10-halbrix-sense',
              label: '[Sense Motive] Read the deep exhaustion and guilt beneath Halbrix’s booming voice.',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's10_halbrix_guilt_read',
              outcomes: {
                criticalSuccess:
                  'She LOATHES Ajban Kimora and the Knights of the Squall! She only agreed to act as their warden because Ajban promised her rare First-Eye astronomical tablets—and she is horrified that he began sacrificing innocent Kituva fishers in Julara. Offer her legitimate Sunbough scholarly sponsorship and she will flip sides completely!',
                success:
                  'Halbrix is a lonely, guilt-ridden historian trapped in a devil’s bargain with slavers—appeal to her love of true scholarship!',
                failure:
                  'Her single amber eye blazes with proud defensiveness behind her bronze spectacles.',
              },
            },
            {
              id: 'opt-s10-halbrix-scholar-pact',
              label: '[Diplomacy / Arcana · Flagship Reform Pact] Invite Halbrix to sever ties with Ajban Kimora, free every remaining captive peacefully, and partner with Sunbough to turn the Vacant Eye into a legitimate Observatory for Practical Research!',
              skill: 'diplomacy',
              dc: 26,
              setsFlag: 's10_halbrix_reformed',
              concludesConversation: true,
              choice: {
                id: 's10_halbrix_fate',
                value: 'reformed_scholar_pact',
                summary: 'Brokered a historic scholarly reform pact with cyclops historian Halbrix Far-Sight, freeing all Vacant Eye captives and opening the Observatory for Practical Research!',
                traits: ['diplomatic', 'scholarly', 'redemptive'],
              },
              outcomes: {
                criticalSuccess:
                  'Halbrix lowers her greatclub slowly, a single huge tear streaking her bronze lens: "A legitimate charter with Sunbough—without a single chain or blood-altar? DONE!" She powers down her Bone-Eye Construct, hands you every cell key, gifts you her **First-Eye Star-Rubbings**, and swears to guard the liberated captives while you race to Julara! (Full 120 XP Climax Bypass + Vacant Eye Practical Research Unlocked!)',
                success:
                  'After a tense silence, Halbrix snaps Ajban’s black-wax contract clean in half! "Free your villagers, Lore-Speakers—my observatory belongs to real scholars now, not murderers in Julara!" (Full 120 XP Climax Bypass + Vacant Eye Practical Research Unlocked!)',
                failure:
                  'Doubt clouds her face: "Sweet words, Kafira teachers—yet Ajban’s assassins will hunt me if I yield weakly! Prove you are strong enough to break his grip!"',
              },
            },
            {
              id: 'opt-s10-halbrix-society',
              label: '[Society / Lore] Discuss the First-Eye Empire’s eclipse cycles using your Red-Silt knowledge to prove Sunbough honors ancient cyclops history!',
              skill: 'society',
              dc: 25,
              stayOnTurn: true,
              setsFlag: 's10_halbrix_impressed',
              outcomes: {
                success:
                  'Halbrix’s eye widens in genuine amazement: "You actually read pre-flood Red-Silt sky-glyphs?! Sit—no, wait, we have no time to sit—tell me honestly what Sunbough could offer a disgraced cyclops oracle!"',
                failure:
                  'She listens attentively, clearly starved for real academic conversation after months surrounded by thugs.',
              },
            },
            {
              id: 'opt-s10-halbrix-fight',
              label: 'Refuse to bargain with a warden who kept Kituva villagers in flooded cages—engage Halbrix and her Bone-Eye Construct!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Halbrix sighs heavily—"So be it!"—as her Bone-Eye Ritual Construct flares with blinding ivory beams!',
              },
            },
          ],
        },
      },
    },

    's10-halbrix-combat': {
      id: 's10-halbrix-combat',
      type: 'combat',
      victoryFlag: 's10_halbrix_combat_won',
      title: 'Lower Sanctum: Halbrix Far-Sight & Bone-Eye Construct',
      location: 'Vacant Eye Lower Level (C13, 36×24)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.halbrixSanctum),
      allowPostCombatRecovery: true,
      nextNodeId: 's10-lower-hub',
    },

    // Area C15: Great Cyclops Excavation Hall (Rescue Iboka)
    's10-slabs-combat': {
      id: 's10-slabs-combat',
      type: 'combat',
      title: 'Three Stone Beds',
      location: 'Vacant Eye Lower Level · Sleeping Slabs (C14)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.cyclopsSleepingSlabs),
      victoryFlag: 's10_slabs_won',
      victoryNarration:
        'The third cyclops is still laughing when it falls over. From the hall beyond comes the ring of picks on stone, and a deeper voice asking who is making that noise.',
      allowPostCombatRecovery: true,
      nextNodeId: 's10-excavation-combat',
    },

    's10-excavation-combat': {
      id: 's10-excavation-combat',
      type: 'combat',
      victoryFlag: 's10_excavation_combat_won',
      title: 'Excavation Hall (C15): The Great Cyclops & Rescuing Iboka',
      location: 'Vacant Eye Lower Level (C15, 36×24)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.greatCyclopsExcavation),
      allowPostCombatRecovery: true,
      nextNodeId: 's10-iboka-reunion',
    },

    's10-iboka-reunion': {
      id: 's10-iboka-reunion',
      type: 'conversation',
      title: 'Excavation Hall Freed — Reunion with Iboka & Kituva Workers',
      location: 'Vacant Eye Lower Level · Area C15',
      introNarration:
        'As the towering Great Cyclops crashes across the excavated flagstones, cheers erupt from the chained Kituva laborers! Among them—bruised but unbroken, having shouted tactical blind-spots throughout the entire brawl—stands **Iboka** *(or, if Iboka stayed on your expedition in Session 8, her spirited young cousin **Malo** carrying her ribbon)*, holding a gleaming **Investigating Exploration Lens** dug from the rubble.',
      startTurnId: 'turn-s10-ibo-1',
      returnNodeId: 's10-lower-hub',
      nextNodeId: 's10-lower-hub',
      turns: {
        'turn-s10-ibo-1': {
          id: 'turn-s10-ibo-1',
          speakerName: 'Iboka & Freed Kituva Laborers',
          speakerRole: 'Rescued Captives',
          text: '"Lore-Speakers—you made it!! They dragged my father Kolnaka north toward Julara’s cliff-town two nights ago! Promise me you’ll let us help get these elders safe—and stop whatever Ajban Kimora is doing beneath that tavern!"',
          options: [
            {
              id: 'opt-s10-ibo-heal',
              label: '[Medicine / Compassion] Unlock every shackle, heal their bruises, and organize the freed villagers for safe return to Kituva.',
              setsFlag: 's10_iboka_rescued',
              concludesConversation: true,
              outcomes: {
                success:
                  'Iboka grips your hands fiercely: "Thank you for never giving up on us—bring my father home from Julara, Professors!"',
              },
            },
            {
              id: 'opt-s10-ibo-lens',
              label: '[Arcana / Inspection] Examine the Investigating Exploration Lens unearthed from the cyclops rubble.',
              skill: 'arcana',
              dc: 25,
              setsFlag: 's10_iboka_rescued',
              concludesConversation: true,
              outcomes: {
                success:
                  'A priceless First-Eye divination lantern lens! It pierces magical disguises and secret doors cleanly—invaluable inside Julara’s Alehouse and Smuggler Caves!',
                failure:
                  'You pack the gilded lens carefully while ensuring Iboka and every Kituva laborer are safely unbound.',
              },
            },
            {
              id: 'opt-s10-ibo-return',
              label: 'See Iboka and the laborers safely sheltered and return to finish clearing the Lower Level.',
              setsFlag: 's10_iboka_rescued',
              concludesConversation: true,
              outcomes: {
                success:
                  'With the Excavation Hall liberated, you step back into the subterranean hub.',
              },
            },
            {
              id: 'opt-s10-ibo-ask-halbrix',
              label: '[Diplomacy / Investigation] Ask Iboka how Halbrix Far-Sight treated the prisoners compared to Warden Yonsa and the Knights.',
              skill: 'diplomacy',
              dc: 23,
              stayOnTurn: true,
              outcomes: {
                success:
                  '"The giant oracle kept yelling at Yonsa’s thugs whenever they struck us—she sneaked extra soup into our buckets twice! If anyone down here can be reasoned with, it’s Halbrix!"',
                failure:
                  'Iboka nods toward the southwest sanctum: "Halbrix barely leaves her star-tables—she cares about those old carvings far more than Ajban’s cult."',
              },
            },
          ],
        },
      },
    },

    // Area C16: Chasm-Stalker Grotto
    's10-grotto-combat': {
      id: 's10-grotto-combat',
      type: 'combat',
      victoryFlag: 's10_grotto_combat_won',
      title: 'Northwest Grotto (C16): Pale Chasm-Stalker',
      location: 'Vacant Eye Lower Level (C16, 36×24)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.chasmStalkerGrotto),
      allowPostCombatRecovery: true,
      nextNodeId: 's10-lower-hub',
    },

    // Area C17-C18: Flooded Cells & Nourishing Gull ("Gully")
    's10-flooded-cells-gully': {
      id: 's10-flooded-cells-gully',
      type: 'conversation',
      title: 'Flooded Cells (C17–C18): Rescuing Nourishing Gull ("Gully")',
      location: 'Vacant Eye Lower Level · Tidal Sea-Cells (36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
      introNarration:
        'Perched cheerfully atop a dry ledge above waist-deep turquoise surf inside Cell C17b sits **Nourishing Gull**—known to everyone as **"Gully"**—a bright-eyed, white-spotted **gnoll prognosticator** using a wet charcoal nub to sketch a remarkably detailed map of a cliff-top coastal town onto her cell wall! Spotting you, her ears perk upright in a huge toothy grin.',
      startTurnId: 'turn-s10-gully-1',
      returnNodeId: 's10-lower-hub',
      nextNodeId: 's10-lower-hub',
      turns: {
        'turn-s10-gully-1': {
          id: 'turn-s10-gully-1',
          speakerName: 'Nourishing Gull ("Gully")',
          speakerRole: 'White-Spotted Gnoll Prognosticator · Julara Ally',
          text: '"Aha!! Just like the tide-bones promised—bright Sunbough teachers arriving right before high tide! Pop this rusty lock for me and I’ll hand you every secret street, back-alley friend, and trapdoor inside **Julara**!"',
          options: [
            {
              id: 'opt-s10-gully-free-and-map',
              label: '[Unlock Cell & Debrief] Spring Gully’s rusty lock, wrap her in a dry cloak, and copy her charcoal map of Julara’s three cliff wards!',
              setsFlag: 's10_gully_rescued',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Gully shakes seawater off her white-spotted fur like a happy hound and draws swiftly: "**Trader’s Landing** holds the storm-gate; **The Granaries** holds **Father Heverin’s** Hall of the Watchful Ibex and the **Iron-Tail Smiths**; and **The Claw** hides **Imara Hearthstone’s Julara Alehouse**—tell Imara *Gully sent you with the smoked herring recipe* and she’ll back your rebellion immediately!" *(Drops Imara’s Session 11 DC significantly!)*',
              },
            },
            {
              id: 'opt-s10-gully-prophecy',
              label: '[Occultism / Sense Motive] Ask Gully what else her tide-bones showed about Ajban Kimora’s ritual beneath the Alehouse.',
              skill: 'occultism',
              dc: 24,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's10_gully_clock_warning',
              outcomes: {
                success:
                  'Gully’s smile fades into fierce focus: "Every twelve hours once they open the cellar pit, a shadow-bell tolls and another captive feeds Ajban’s dark patron—saving Kolnaka means rallying Julara’s four factions FAST, then striking straight down without lingering!"',
                failure:
                  'Gully taps her ribs: "Move fast once you hit Julara’s Alehouse—bad magic is counting down in the dark below!"',
              },
            },
            {
              id: 'opt-s10-gully-ask-factions',
              label: '[Society] Ask Gully who in Julara hates the Knights of the Squall enough to fight back.',
              stayOnTurn: true,
              setsFlag: 's10_gully_faction_intel',
              outcomes: {
                success:
                  'Gully counts on four claws: "1) **Zihara & Ukuyo Iron-Tail** hiding rebel swords in their forge; 2) **Grinning Lexa** of the Third Current thieves’ guild; 3) cursed watch **Captain Eight Briar-Rains** who can’t look at the open sky; and 4) my dear friend **Imara Hearthstone** at the Alehouse! Rally ’em all under fallen paladin **Father Heverin**!"',
              },
            },
            {
              id: 'opt-s10-gully-escort',
              label: 'Welcome Gully aboard as your guide and step back into the Lower Level hub!',
              setsFlag: 's10_gully_rescued',
              concludesConversation: true,
              outcomes: {
                success:
                  'Gully hoists her satchel with a cheerful bark—"Onward to Julara, teachers—the storm owes us a victory!"',
              },
            },
          ],
        },
      },
    },

    // ── 5. SESSION 10 DEBRIEF (LEVEL 11) ───────────────────────────────────
    's10-debrief': {
      id: 's10-debrief',
      type: 'debrief',
      title: 'Session 10 Complete — Vacant Eye Liberated & Level 11 Reached!',
      location: 'Northern Coastal Road Toward Julara',
      xpAward: 1000,
      // 1500 gp for the party of four.
      goldAwardPerPc: 375,
      reputationAward: 5,
      factionAffected: 'Grand Archive',
      setsFlag: 's10_vacant_eye_cleared',
      baseSummary:
        'You have conquered—or peacefully reformed!—the **Prison of the Vacant Eye** and reached **Level 11**! **Iboka**, **Gully**, and the captive Kituva laborers are free, your cohort’s newly harnessed **Giant Riding Frogs** bound northward into the howling coastal gale, and forty miles ahead atop sea-lashed cliffs waits **Julara**—where **Kolnaka** and five villagers hang on the edge of a seventy-two-hour **Sacrifice Clock**!',
      chronicleSummary:
        'Completed Book 3, Chapter 3 (Prison of the Vacant Eye): infiltrated the skull-crag fortress, captured Warden Yonsa’s Julara transfer roster, resolved Halbrix Far-Sight’s sanctum, rescued Iboka and gnoll prognosticator Gully, and secured Giant Riding Frogs for the storm march to Julara (Level 11).',
      nextArcTeaser:
        'Next in Chapter 11 (Julara’s Plight & The Smuggler Caves): unite the cliff-town’s four rebel factions and reach Ajban Kimora before the sacrifices are complete.',
    },
  },
};
