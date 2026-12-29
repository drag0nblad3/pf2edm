import { ASHES_BACKDROP_URIS, resolveAshesNpcPortraitUri } from './artMetadata';
import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { ASHES_ACT1_ENCOUNTER_MAP } from './mapsAndEncounters';
import { ASHES_ACT1_EXPANDED_ENCOUNTER_MAP } from './encountersAct1Expanded';
import {
  S0_EVENING_WATCH_DOWNTIME,
  S1_BONE_COURIER_CHASE,
  S2_OSSUARY_PUZZLE_EXPLORATION,
  S3_SILVER_BRIEFING,
  S4_ACT1_DOWNTIME,
  S4_CORVUS_CIPHER_PUZZLE,
} from './nonCombatAct1';

/**
 * Playable Session 0 and Act I chapters (Sessions 0-4, Levels 1-4) for
 * Ashes of the Whispering Tyrant. Compiled directly through PF2EDM's shared
 * encounter compiler and validated against SessionModule graph rules.
 */

export const ASHES_SESSION_0_MUSTER: SessionModule = {
  id: 'ashes-s00-lantern-watch-muster',
  schemaVersion: 2,
  sessionNumber: 0,
  title: 'Muster at Lantern Watch',
  subtitle: 'Level 1 · Orientation, Content Advisory & Dormant Relic Inheritance',
  golarionRegion: 'Ustalav Border · Lantern Watch Chapel-Keep',
  levelRange: { min: 1, max: 1 },
  advancementXp: 1000,
  downtimeDays: 0,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Arrive at Lantern Watch on the misty ridge between Ustalav and the Gravelands, review campaign tone and content advisories, inherit a dormant Lastwall crusader keepsake from Warden-Confessor Mirela, and clear a wandering Risen Watchman Cadaver breaching the salt-line.',
  continuityNotes:
    'Completion is the Level 2 milestone and unlocks each hero’s Primary Crusader Relic Aspect before Session 1.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-ash-salt',
      title: 'Thinning Border Salt-Lines',
      hintText:
        'Lantern Watch’s consecrated salt casks are nearly empty; a Pharasmin wagon out of Tamrivena is already two days overdue.',
      originSession: 0,
      status: 'seeded',
      triggerFlag: 'ashes_s0_salt_inspected',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 'ashes-s0-orientation',
      defaultTargetId: 'ashes-s0-courtyard',
      targetNodeId: 'ashes-s0-debrief',
      requiresFlag: 'ashes_s0_orientation_skipped',
      label: 'Skip tutorial and advance directly to Level 2',
      xpReward: 0,
    },
  ],
  startNodeId: 'ashes-s0-orientation',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s0-orientation': {
      id: 'ashes-s0-orientation',
      type: 'conversation',
      title: 'Lanterns Against the Gravelands Fog',
      location: 'Lantern Watch · Gatehouse Arch',
      backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
      npcId: 'ashes-npc-ser-halden-kerr',
      restAvailability: 'full',
      restReason: 'Arrival dusk at Lantern Watch; full preparations complete.',
      introNarration:
        'Cold grey fog rolls down from the western ridge as amber gatehouse lanterns flare to life along Lantern Watch’s battered curtain wall. Ser Halden Kerr waits beneath the chapel arch in dented silvered mail, his ash-dusted cloak smelling of woodsmoke and salt.',
      startTurnId: 'turn-advisory',
      returnNodeId: 'ashes-s0-courtyard',
      nextNodeId: 'ashes-s0-courtyard',
      turns: {
        'turn-advisory': {
          id: 'turn-advisory',
          speakerName: 'Ser Halden Kerr',
          speakerRole: 'Watch-Commander of Lantern Watch',
          text: '"Welcome to the ash-line, volunteers. Before you sign the muster roll, hear the truth of this frontier: we fight undead, plague-blight, Whispering Way zealots, displaced refugees, and bleak gothic horror—from cursed flesh-grafts to fallen knights who remember their old oaths. We hold the lanterns so ordinary parishes do not stand alone in the dark. Would you like a brief orientation, your keepsake rite, and a salt-line drill, or are you seasoned hands ready to muster at Level 2?"',
          options: [
            {
              id: 'opt-s0-play',
              label: '"Walk us through the watch, Commander. Show us the salt-line."',
              concludesConversation: true,
              outcomes: {
                success: '"Good. Check the courtyard wards and speak with Warden-Confessor Mirela before night settles."',
              },
            },
            {
              id: 'opt-s0-skip',
              label: '"We know the ash-line already (skip orientation and advance to Level 2)."',
              setsFlag: 'ashes_s0_orientation_skipped',
              concludesConversation: true,
              outcomes: {
                success: '"Understood. Mirela will log your keepsakes at once—rest up before the Tamrivena dispatch."',
              },
            },
          ],
        },
      },
    },
    'ashes-s0-courtyard': {
      id: 'ashes-s0-courtyard',
      type: 'exploration',
      title: 'Dusk Along the Outer Curtain Wall',
      location: 'Lantern Watch · Outer Courtyard',
      backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
      narration:
        'Refugee carts huddle beneath the chapel portico while Tomas Vane polishes silvered lantern reflectors beside the iron braziers. Choose an exploration activity and inspect the courtyard before entering the chapel reliquary.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 0,
      hotspots: [
        {
          id: 'hs-s0-salt-trench',
          label: 'Inspect the southern salt-line trench',
          description: 'Examine the pale consecrated salt barrier strung across the southern portcullis.',
          skill: 'religion',
          dc: 13,
          setFlagOnSuccess: 'ashes_s0_salt_inspected',
          noticesSeedId: 'ashes-seed-ash-salt',
          outcomes: {
            criticalSuccess: 'Rain and drifting ash have thinned the trench to a thread; you note the ward will barely hold until the Tamrivena salt-cart arrives.',
            success: 'The salt-line is worn thin and damp—Lantern Watch desperately needs fresh consecrated salt from Tamrivena.',
            failure: 'The pale line looks weathered, though the twin iron braziers keep the fog at bay for now.',
            criticalFailure: 'Damp ash clumps on your boots, though a sentry quickly reminds you the Tamrivena salt-cart is overdue.',
          },
        },
        {
          id: 'hs-s0-calm-refugees',
          label: 'Steady a frightened Lastwall refugee family',
          description: 'Offer warm reassurance or field medicine to travelers newly arrived from the western road.',
          skill: 'diplomacy',
          dc: 13,
          setFlagOnSuccess: 'ashes_s0_refugees_steadied',
          outcomes: {
            criticalSuccess: 'Your calm poise settles the whole portico; an elderly wheelwright presses a silver spiral charm into your hand with gratitude.',
            success: 'The travelers breathe easier beneath the chapel lanterns and share word of eerie bone-markers along the Tamrivena road.',
            failure: 'They nod politely, still glancing nervously toward the fog beyond the portcullis.',
            criticalFailure: 'Your mention of the Gravelands startles a child, though Mirela gently steps in with warm cider.',
          },
        },
      ],
      nextLabel: 'Enter the Chapel Reliquary',
      nextNodeId: 'ashes-s0-relic-rite',
    },
    'ashes-s0-relic-rite': {
      id: 'ashes-s0-relic-rite',
      type: 'conversation',
      title: 'Inheritance of the Fallen Watch',
      location: 'Lantern Watch · Chapel Reliquary',
      backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
      npcId: 'ashes-npc-warden-mirela',
      introNarration:
        'Inside the candlelit chapel, Warden-Confessor Mirela Vance uncovers a velvet tray holding salvaged Lastwall keepsakes—a dented sword pommel, a tarnished lantern-charm, a cracked phylactery-locket, a silvered shield-boss, and a Pharasmin censer.',
      startTurnId: 'turn-keepsake',
      returnNodeId: 'ashes-s0-skirmish',
      nextNodeId: 'ashes-s0-skirmish',
      turns: {
        'turn-keepsake': {
          id: 'turn-keepsake',
          speakerName: 'Warden-Confessor Mirela Vance',
          speakerRole: 'Pharasmin Reliquary Archivist',
          text: '"Every piece on this tray was carried by someone who refused to let the dark take Vigil unchallenged. Touch the keepsake that answers your oath. While dormant, it merely glows near unquiet dead—yet when we consecrate stolen shrines, these relics will awaken alongside you."',
          options: [
            {
              id: 'opt-keepsake-light-life',
              label: 'Claim a tarnished Lantern-Charm or Pharasmin Censer (Light / Life resonance).',
              setsFlag: 'ashes_relic_keepsake_inherited',
              concludesConversation: true,
              outcomes: {
                success: 'A warm amber spark flickers inside the tarnished silver—then flares suddenly as the courtyard bell clangs twice in alarm!',
              },
            },
            {
              id: 'opt-keepsake-steel-soul',
              label: 'Claim a Lastwall Sword Pommel, Shield-Boss, or Locket (Metal / Soul / Death / Shadow resonance).',
              setsFlag: 'ashes_relic_keepsake_inherited',
              concludesConversation: true,
              outcomes: {
                success: 'Cold steel warms to your grip with a quiet resonant hum—just as a sentry shouts from the southern gate!',
              },
            },
          ],
        },
      },
    },
    'ashes-s0-skirmish': {
      id: 'ashes-s0-skirmish',
      type: 'combat',
      title: 'Breach at the Salt-Line',
      location: 'Lantern Watch · Outer Gate Courtyard',
      encounter: compileEncounterSpec(ASHES_ACT1_ENCOUNTER_MAP.gateSkirmish),
      victoryFlag: 'ashes_s0_skirmish_won',
      victoryNarration:
        'The brittle watchman collapses into grey bone and ash just inside the salt-line. Ser Halden lowers his visor and nods approvingly: "Clean work. Tend your wounds, refocus your magic, and log your keepsakes with Mirela."',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s0-evening-watch',
    },
    [S0_EVENING_WATCH_DOWNTIME.id]: S0_EVENING_WATCH_DOWNTIME,
    'ashes-s0-debrief': {
      id: 'ashes-s0-debrief',
      type: 'debrief',
      title: 'Sworn to the Lantern Watch',
      location: 'Lantern Watch Chapel-Keep',
      baseSummary:
        'Your squad is entered into Lantern Watch’s border ledger, your dormant Lastwall keepsakes are logged, and the gatehouse holds through the night. Advance to Level 2 and awaken each hero’s Primary Crusader Relic Aspect before riding out on the Tamrivena road.',
      xpAward: 0,
      goldAwardPerPc: 15,
      reputationAward: 1,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 1 — The Salt-Cart from Tamrivena (Level 2).',
    },
  },
};

export const ASHES_SESSION_1_SALT_CART: SessionModule = {
  id: 'ashes-s01-salt-cart-tamrivena',
  schemaVersion: 2,
  sessionNumber: 1,
  title: 'The Salt-Cart from Tamrivena',
  subtitle: 'Act I, Chapter 1 · Fog-Bound Supply Escort (Level 2)',
  golarionRegion: 'Southern Ustalav · Tamrivena Crossroads',
  levelRange: { min: 2, max: 2 },
  advancementXp: 500,
  downtimeDays: 3,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Ride east along the fog-draped Tamrivena road across a full 3-encounter border convoy day: break Whispering Way bone-runner outriders, fight through the milestone crossroads ambush, and defend the salvaged salt-wagon against a twilight ghoul pack outside Lantern Watch.',
  continuityNotes:
    'Saving the salt casks eases Ash-Line Pressure by 1 and wins Church of Pharasma trust; the bone-markers point directly toward Sallowfield Parish.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-bone-markers',
      title: 'Bone-Markers of the Second Fire',
      hintText:
        'Paired knuckle-bones hung from waxed cord mark a Whispering Way relay route leading straight toward Sallowfield’s parish chapel.',
      originSession: 1,
      status: 'seeded',
      triggerFlag: 'ashes_bone_markers_found',
    },
    {
      id: 'ashes-seed-seventh-lantern',
      title: 'The Notched Palatine Seal #19 ("Lantern Seven")',
      hintText:
        'A duplicate Ustalavic Palatine diplomatic wax-die carrying a hidden siphon notch was used to leak Tamrivena’s salt-cart schedule from inside Lepidstadt.',
      originSession: 1,
      status: 'seeded',
      triggerFlag: 'ashes_seventh_lantern_clue',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s1-salt-saved',
      question:
        'Holding the crossroads saved Lantern Watch’s consecrated salt for another month, yet those bone-markers prove the Whispering Way is charting Ustalavic roads openly. How does your squad feel knowing the border is already being mapped from within?',
      requiresFlag: 'ashes_salt_convoy_saved',
      priority: 12,
      dmNote: 'Connects Session 1 rescue to Act I conspiracy stakes.',
    },
  ],
  startNodeId: 'ashes-s1-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s1-briefing': {
      id: 'ashes-s1-briefing',
      type: 'conversation',
      title: 'Overdue Out of Tamrivena',
      location: 'Lantern Watch · Watch-Table',
      backdropUrl: ASHES_BACKDROP_URIS.lanternWatch,
      npcId: 'ashes-npc-ser-halden-kerr',
      restAvailability: 'full',
      introNarration:
        'Dawn brings only pale milk-colored fog over the ridge. Ser Halden Kerr taps a charcoal-drawn county map beside Tomas Vane’s ledger of dwindling salt casks.',
      startTurnId: 'turn-dispatch',
      returnNodeId: 'ashes-s1-road-investigation',
      nextNodeId: 'ashes-s1-road-investigation',
      turns: {
        'turn-dispatch': {
          id: 'turn-dispatch',
          speakerName: 'Ser Halden Kerr',
          speakerRole: 'Watch-Commander of Lantern Watch',
          text: '"Brother Oren’s salt-wagon left Tamrivena three days ago and never cleared the Sallowfield turnoff. Palatine Magistrate Ilona Dracov refuses to send county riders until we bring proof of Gravelands raiders on Ustalavic soil. Find that wagon, save the consecrated salt if you can, and bring back proof of whatever struck it."',
          options: [
            {
              id: 'opt-s1-ask-dracov',
              label: '"Why is Lady Dracov stalling when undead are already probing the ridge?"',
              stayOnTurn: true,
              outcomes: {
                success: '"Because admitting the Gravelands crossed the border forces Caliphas to mobilize—and nobles fear panic more than fog. Bring her hard proof and she cannot look away."',
              },
            },
            {
              id: 'opt-s1-ride-out',
              label: '"We’ll take the eastern cobblestone road at once."',
              concludesConversation: true,
              outcomes: {
                success: '"Keep your newly awakened relics close—and watch the milestone shrines."',
              },
            },
          ],
        },
      },
    },
    'ashes-s1-road-investigation': {
      id: 'ashes-s1-road-investigation',
      type: 'exploration',
      title: 'Signs Along the Tamrivena Road',
      location: 'Tamrivena Cobblestone Crossroads · Fog Approach',
      backdropUrl: ASHES_BACKDROP_URIS.tamrivenaRoad,
      narration:
        'Half a day east, the pines close in around a muddy cobblestone intersection. Ahead through the mist, a split salt-wagon lies overturned across the western lane while candlelight flickers inside a stone Pharasmin milestone shrine hung with strange pale bone-charms.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s1-bone-markers',
          label: 'Study the bone-markers nailed to the milestone shrine',
          description: 'Identify the Whispering Way relay markings before closing on the wagon.',
          skill: 'religion',
          dc: 15,
          setFlagOnSuccess: 'ashes_bone_markers_found',
          noticesSeedId: 'ashes-seed-bone-markers',
          outcomes: {
            criticalSuccess: 'You recognize Whispering Way directional ciphers etched in bone-ink: they mark a harvest conduit leading directly to Sallowfield Parish—and warn of a ghoul stalker perched near the shrine.',
            success: 'The knotted knuckle-bones are Whispering Way trail markers pointing north-east toward Sallowfield Parish.',
            failure: 'The charms are unmistakably necromantic, though their cipher eludes you until you inspect them closer.',
            criticalFailure: 'A snap of dry pine twigs betrays movement behind the shrine before you finish reading the marks.',
          },
        },
        {
          id: 'hs-s1-wagon-tracks',
          label: 'Track drag marks in the mud ruts',
          description: 'Read the wagon wheel ruts and clawed footprints circling the overturned cart.',
          skill: 'survival',
          dc: 15,
          setFlagOnSuccess: 'ashes_s1_tracks_read',
          outcomes: {
            criticalSuccess: 'The mules bolted east toward safety, but four undead lingered to spoil the salt casks—including a swift predator crouched behind the shrine.',
            success: 'Clawed prints and shambling drag marks encircle the overturned cart; the courier escaped, leaving the salt behind.',
            failure: 'Rainwater has pooled in the deep wagon ruts, blurring how many foes wait ahead.',
            criticalFailure: 'Your boot slips in the mud, drawing a dry hiss from the mist around the wagon.',
          },
        },
        {
          id: 'hs-s1-shrine-ledger',
          label: 'Search Brother Oren’s weatherproof saddle-pouch',
          description: 'Recover Tamrivena dispatch papers tucked beneath the cracked milestone shrine.',
          skill: 'society',
          dc: 15,
          setFlagOnSuccess: 'ashes_s1_oren_notes',
          goldFoundGp: 8,
          outcomes: {
            criticalSuccess: 'You recover 8 gp in Pharasmin road-toll silver and Oren’s note warning that a hooded runner was shadowing his wagon since sunrise.',
            success: 'You recover 8 gp in toll coin and note a warning about a hooded scout tailing the wagon.',
            failure: 'Damp ink blurs the courier’s route notes.',
          },
        },
        {
          id: 'hs-s1-palatine-countermark',
          label: 'Inspect the wax countermark stamped beneath the road-pass seal',
          description:
            'Compare the Tamrivena courier clearance stamp against official Palatine Council stationery (Society or Thievery DC 16).',
          skill: 'society',
          dc: 16,
          setFlagOnSuccess: 'ashes_seventh_lantern_clue',
          noticesSeedId: 'ashes-seed-seventh-lantern',
          outcomes: {
            criticalSuccess:
              'Wait—beneath the shattered Pharasmin wax lies a notched **Lepidstadt Palatine Seal #19** countermark! Someone inside Lady Dracov’s own courier hall leaked this salt-cart’s exact departure hour!',
            success:
              'You spot an anomalous notched **Palatine Seal #19** countermark tucked inside the broken dispatch tube—proof of a border mole inside Lepidstadt.',
            failure: 'Rain-soaked parchment obscures the second wax impression.',
          },
        },
      ],
      nextLabel: 'Clear the Fog-Road Outriders',
      nextNodeId: 'ashes-s1-vanguard-combat',
    },
    'ashes-s1-vanguard-combat': {
      id: 'ashes-s1-vanguard-combat',
      type: 'combat',
      title: 'Fog-Road Outriders',
      location: 'Tamrivena Eastern Road · Pine Approach',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s1RoadsideVanguard),
      victoryFlag: 'ashes_s1_vanguard_cleared',
      victoryNarration:
        'The bone-runner drops its wax-knotted trail cords in the mud as the skeletal wolves shatter. Just around the next foggy bend, lanterns flicker beside the overturned Pharasmin salt-wagon.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s1-crossroads-combat',
    },
    'ashes-s1-crossroads-combat': {
      id: 'ashes-s1-crossroads-combat',
      type: 'combat',
      title: 'Ambush at the Milestone Shrine',
      location: 'Tamrivena Milestone Crossroads',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_ENCOUNTER_MAP.crossroadsAmbush),
      victoryFlag: 'ashes_s1_crossroads_cleared',
      victoryNarration:
        'Silence settles back over the pines as the last undead collapses into the wet cobblestones. Amid the spilled salt, you recover a stamped Pharasmin dispatch tube signed by "Brother Corvus Vael"—but howls rise along the ridge road as you hitch the salvaged casks back toward Lantern Watch!',
      noticesSeedOnVictoryId: 'ashes-seed-bone-markers',
      allowPostCombatRecovery: false,
      nextNodeId: 'ashes-s1-wagon-chase',
    },
    [S1_BONE_COURIER_CHASE.id]: S1_BONE_COURIER_CHASE,
    'ashes-s1-pursuit-combat': {
      id: 'ashes-s1-pursuit-combat',
      type: 'combat',
      title: 'Ghouls on the Salt-Wagon Trail',
      location: 'Lantern Watch Southern Approach · Dusk',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s1RidgePursuit),
      victoryFlag: 'ashes_salt_convoy_saved',
      victoryNarration:
        'Lantern Watch’s gatehouse braziers flare as the last ridge ghoul falls short of the salt-line. Ser Halden Kerr’s militia drags the surviving casks inside the curtain wall.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s1-debrief',
    },
    'ashes-s1-debrief': {
      id: 'ashes-s1-debrief',
      type: 'debrief',
      title: 'Proof on the Border Road',
      location: 'Lantern Watch Chapel-Keep',
      baseSummary:
        'You escort the surviving salt casks and bone-marker evidence back to Lantern Watch. Warden-Confessor Mirela frowns at the mention of Sallowfield Parish—the hamlet has bolted its chapel doors and stopped answering border dispatches.',
      xpAward: 300,
      goldAwardPerPc: 20,
      reputationAward: 1,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 2 — Bells of Sallowfield Parish (Side/Consecration Site 1, Level 2).',
    },
  },
};

export const ASHES_SESSION_2_SALLOWFIELD: SessionModule = {
  id: 'ashes-s02-bells-of-sallowfield',
  schemaVersion: 2,
  sessionNumber: 2,
  title: 'Bells of Sallowfield Parish',
  subtitle: 'Act I, Chapter 2 · Parish Parley & First Consecration Site (Level 2)',
  golarionRegion: 'Southern Ustalav · Sallowfield Hamlet & Charnel Crypt',
  levelRange: { min: 2, max: 2 },
  advancementXp: 500,
  downtimeDays: 4,
  ventureCaptain: 'Warden-Confessor Mirela Vance',
  summary:
    'Win over Sallowfield’s elders via PF2e Influence, then fight through a 4-encounter haunted parish and catacomb crawl—clearing churchyard dead, the belfry nave, the ossuary gallery, and the desecrated crypt—to reclaim Consecration Site 1.',
  continuityNotes:
    'Completing the east-dais objective or purifying the crypt afterward unlocks Consecration Site 1 (`ashes_consecration_site_1`), lowers Ash-Line Pressure, and exposes forged circuit-priest visit seals.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-forged-visitation',
      title: 'Brother Corvus’s Double-Stamped Visitation Seal',
      hintText:
        'The crypt lock was opened from the inside using a visiting Pharasmin circuit-priest’s wax pass—bearing a faint bone-stylus notch beneath the spiral.',
      originSession: 2,
      status: 'seeded',
      triggerFlag: 'ashes_s2_seal_examined',
    },
  ],
  startNodeId: 'ashes-s2-parish-influence',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s2-parish-influence': {
      id: 'ashes-s2-parish-influence',
      type: 'influence',
      title: 'Locked Doors of Sallowfield',
      location: 'Sallowfield Parish Square',
      backdropUrl: ASHES_BACKDROP_URIS.sallowfieldAbbey,
      restAvailability: 'short_only',
      narration:
        'Iron shutters bar every window around Sallowfield’s wet cobble square. Reeve Aldric Voss stands on the chapel steps gripping a silvered pitchfork beside anxious gravedigger Sister Danica. Convince the parish you are defenders—not Lastwall requisitioners or cultists—to obtain the crypt keys and local support.',
      totalRounds: 3,
      xpReward: 60,
      durationMinutes: 45,
      npcs: [
        {
          id: 'sallowfield-reeve-voss',
          name: 'Reeve Aldric Voss',
          role: 'Village Elder & Militia Bailiff',
          portraitUrl: resolveAshesNpcPortraitUri('sallowfield-reeve-voss') ?? undefined,
          appearance: 'Broad-shouldered Ustalavic farmer in damp wool cloak, silver spiral pinned to his collar.',
          perceptionDC: 15,
          willDC: 16,
          discoverySkills: [
            { skill: 'society', dc: 14, reveals: 'Voss fears Lastwall banners will draw Whispering Way reprisals onto his village.' },
            { skill: 'deception', dc: 15, reveals: 'He keeps glancing nervously toward the chained stone crypt doors beneath the chapel.' },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 15, note: 'Promise to shield Sallowfield civilians without seizing their grain.' },
            { skill: 'religion', dc: 15, note: 'Invoke Pharasma’s rites and show Warden Mirela’s spiral seal.' },
            { skill: 'medicine', dc: 14, note: 'Tend a feverish militia boy huddled behind the parish cart.' },
          ],
          biases: ['Suspicious of Palatine tax collectors and armed outsiders.'],
          weaknesses: ['Deeply moved by genuine protection of local families and Pharasmin respect.'],
          resistances: ['Intimidation raises his resolve (+2 DC).'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Iron Crypt Key Handed Over',
              rewardDescription: 'Reeve Voss unlocks the chapel stairwell and warns you about spore-mold in the lower alcove.',
              setsFlag: 'ashes_s2_crypt_key_granted',
            },
            {
              points: 4,
              rewardTitle: 'Sallowfield Parish Allied',
              rewardDescription: 'Sallowfield agrees to shelter Lantern Watch refugees and ring warning bells along the road.',
              setsFlag: 'ashes_sallowfield_allied',
            },
          ],
        },
        {
          id: 'sallowfield-sister-danica',
          name: 'Sister Danica',
          role: 'Parish Gravedigger & Pharasmin Lay-Warden',
          portraitUrl: resolveAshesNpcPortraitUri('sallowfield-sister-danica') ?? undefined,
          appearance: 'Wiry woman in mud-caked apron gripping an iron-shod shovel wrapped in silver spiral cord.',
          perceptionDC: 16,
          willDC: 15,
          discoverySkills: [
            { skill: 'religion', dc: 14, reveals: 'Danica noticed the visiting priest Brother Corvus never touched the chapel holy-water basin.' },
            { skill: 'medicine', dc: 14, reveals: 'She has been burning thyme and salt to hold back spore-mold climbing out of the crypt steps.' },
          ],
          influenceSkills: [
            { skill: 'religion', dc: 14, note: 'Speak the proper Pharasmin twilight blessing for unsettled dead.' },
            { skill: 'nature', dc: 15, note: 'Discuss clearing the toxic charnel mold cleanly without scorching the beams.' },
            { skill: 'diplomacy', dc: 15, note: 'Promise to return Sallowfield’s parish relics untouched after purifying the crypt.' },
          ],
          biases: ['Distrusts smooth-talking circuit-priests after Corvus’s visit.'],
          weaknesses: ['Respects genuine reverence for the dead and practical gravedigger grit.'],
          resistances: ['Deception falls flat against her sharp graveyard instincts (+2 DC).'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Belfry Rope-Warning Shared',
              rewardDescription: 'Danica warns you a flaming skull nests in the cracked belfry above the chapel nave.',
              setsFlag: 'ashes_s2_belfry_warning',
            },
            {
              points: 4,
              rewardTitle: 'Gravedigger’s Salt Satchel',
              rewardDescription: 'Danica hands over fresh consecrated grave-salt and sketches the three Pharasmin hourglass seals below.',
              setsFlag: 'ashes_s2_danica_allied',
            },
          ],
        },
      ],
      nextNodeId: 'ashes-s2-crypt-antechamber',
    },
    'ashes-s2-crypt-antechamber': {
      id: 'ashes-s2-crypt-antechamber',
      type: 'exploration',
      title: 'The Damp Charnel Steps',
      location: 'Sallowfield Chapel · Crypt Antechamber',
      backdropUrl: ASHES_BACKDROP_URIS.sallowfieldAbbey,
      narration:
        'A cold draft smelling of wet limestone and ozone rises from the chapel undercroft. Pale spores coat the west archway while cracked wax shards litter the broken lock-bar.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s2-charnel-mold',
          label: 'Clear the Charnel Spore Mold (Poisonous Mold hazard)',
          description: 'Spot and burn or clear the toxic fungus clinging to the crypt stairwell before entering.',
          skill: 'nature',
          dc: 16,
          setFlagOnSuccess: 'ashes_s2_mold_cleared',
          outcomes: {
            criticalSuccess: 'You neutralize the spore patch cleanly with lamp-oil and salt, opening an unobstructed retreat line.',
            success: 'You scrape the damp fungal shelf clear without disturbing the spore sacs.',
            failure: 'A brief cough of grey spores forces the squad to hold breath while hurrying past.',
            criticalFailure: 'Spore dust bursts across the steps, stinging eyes and alerting the bone-hounds below.',
          },
        },
        {
          id: 'hs-s2-wax-seal',
          label: 'Inspect the shattered Pharasmin visitation seal',
          description: 'Examine who unlocked Sallowfield’s crypt from the inside.',
          skill: 'occultism',
          dc: 15,
          setFlagOnSuccess: 'ashes_s2_seal_examined',
          noticesSeedId: 'ashes-seed-forged-visitation',
          outcomes: {
            criticalSuccess: 'The wax bears circuit-priest Brother Corvus Vael’s exact signet—altered with a Whispering Way siphon rune that feeds energy toward the old abbey north of town.',
            success: 'A visiting Pharasmin priest opened this crypt peacefully two nights ago and left a necromantic siphon glyph on the lintel.',
            failure: 'The broken wax seal looks official, though the inner doorway smells strongly of brimstone and grave-ash.',
            criticalFailure: 'The brittle wax crumbles in your glove, leaving only smeared soot.',
          },
        },
      ],
      nextLabel: 'Cross the Haunted Churchyard',
      nextNodeId: 'ashes-s2-churchyard-combat',
    },
    'ashes-s2-churchyard-combat': {
      id: 'ashes-s2-churchyard-combat',
      type: 'combat',
      title: 'Watchers in the Parish Yews',
      location: 'Sallowfield Chapel · Outer Churchyard',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s2ChurchyardGate),
      victoryFlag: 'ashes_s2_churchyard_cleared',
      victoryNarration:
        'The risen sexton collapses beside the iron lychgate, clearing the way into Sallowfield’s rain-darkened chapel nave where a pale fire dances among the bell ropes.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s2-belfry-combat',
    },
    'ashes-s2-belfry-combat': {
      id: 'ashes-s2-belfry-combat',
      type: 'combat',
      title: 'Risen Beneath the Cracked Belfry',
      location: 'Sallowfield Chapel · Cracked Nave',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s2BelfryNave),
      victoryFlag: 'ashes_s2_belfry_cleared',
      victoryNarration:
        'The burning skull drops like quenched slag onto the flagstones, revealing the unbarred limestone stair descending into the outer ossuary gallery.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s2-ossuary-puzzle',
    },
    [S2_OSSUARY_PUZZLE_EXPLORATION.id]: S2_OSSUARY_PUZZLE_EXPLORATION,
    'ashes-s2-ossuary-combat': {
      id: 'ashes-s2-ossuary-combat',
      type: 'combat',
      title: 'Charnel Alcove Scrabblers',
      location: 'Sallowfield Undercroft · Ossuary Gallery',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s2OssuaryGallery),
      victoryFlag: 'ashes_s2_ossuary_cleared',
      victoryNarration:
        'Scraping claws go still in the bone-lined niches. Just beyond the double stone archway glows the defiled Pharasmin consecration dais.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s2-crypt-combat',
    },
    'ashes-s2-crypt-combat': {
      id: 'ashes-s2-crypt-combat',
      type: 'combat',
      title: 'The Desecrated Charnel Steps',
      location: 'Sallowfield Parish Charnel Crypt',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_ENCOUNTER_MAP.sallowfieldCrypt),
      victoryFlag: 'ashes_s2_crypt_cleared',
      victoryNarration:
        'As the Fallen Ozem Vanguard’s rusted blade clatters to the flagstones, the hourglass consecration circle on the east dais flares clear silver-white. Sallowfield’s parish bells ring softly overhead for the first time in a week.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s2-debrief',
    },
    'ashes-s2-debrief': {
      id: 'ashes-s2-debrief',
      type: 'debrief',
      title: 'First Consecration Site Reclaimed',
      location: 'Sallowfield Parish & Lantern Watch',
      baseSummary:
        'Sallowfield’s crypt is purified—establishing Consecration Site 1, easing Ash-Line Pressure, and opening a safe Pharasmin way-shrine east of Lantern Watch. Advance toward Level 3 as scouts report silver-scarred wolves raiding the Shudderwood edge.',
      xpAward: 150,
      goldAwardPerPc: 25,
      setsFlag: 'ashes_consecration_site_1',
      reputationAward: 1,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 3 — The Silver-Scarred Pack (Level 3).',
    },
  },
};

export const ASHES_SESSION_3_SHUDDERWOOD: SessionModule = {
  id: 'ashes-s03-silver-scarred-pack',
  schemaVersion: 2,
  sessionNumber: 3,
  title: 'The Silver-Scarred Pack',
  subtitle: 'Act I, Chapter 3 · Shudderwood Track & Wolf-Pack Truce (Level 3)',
  golarionRegion: 'Southern Shudderwood · Mist-Pine Glade',
  levelRange: { min: 3, max: 3 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'A taut, 2-combat wilderness tracking and diplomacy day in Shudderwood: clear Whispering Way trail snares and soul-trapper outriders, negotiate a fragile truce with Alpha Varek of the Silver-Scarred Pack, and break the cultist clearing camp.',
  continuityNotes:
    'Brokering `ashes_shudderwood_truce` removes the Werewolf from the hostile encounter roster via native `conditionalFlag` and secures Shudderwood border scouts for Acts II-IV.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-abbey-conduit',
      title: 'The Sallowfield Abbey Reliquary Siphon',
      hintText:
        'A ciphered manifest inside the stolen Lastwall banner-case names Sallowfield’s ruined hilltop abbey as Brother Corvus Vael’s staging crucible.',
      originSession: 3,
      status: 'seeded',
      triggerFlag: 'ashes_banner_case_recovered',
    },
    {
      id: 'ashes-seed-malrik-oath',
      title: 'The Torn Ribbon of the Third Sun-Lance',
      hintText:
        'A scorched gold pennon recovered from the stolen Lastwall banner-wagon records Sir Malrik’s final order: "Hold the Third Bridge until four hundred citizens cross."',
      originSession: 3,
      status: 'seeded',
      triggerFlag: 'ashes_malrik_clue_1_banner',
    },
  ],
  startNodeId: 'ashes-s3-silver-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S3_SILVER_BRIEFING.id]: S3_SILVER_BRIEFING,
    'ashes-s3-forest-track': {
      id: 'ashes-s3-forest-track',
      type: 'exploration',
      title: 'Snares Beneath the Mist-Pines',
      location: 'Shudderwood Approach Trail',
      backdropUrl: ASHES_BACKDROP_URIS.tamrivenaRoad,
      restAvailability: 'short_only',
      wildernessMedicine: true,
      freshMedicineIngredients: true,
      narration:
        'Moonlight filters through dripping spruce boughs as you follow dragged iron wheel-tracks into Shudderwood. Wire nooses and deadfall ropes glint faintly between the mossy trunks—laid not by beasts, but by mortal trappers.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s3-snare-deadfall',
          label: 'Spot and disable the Whispering Way wire-snare & deadfall',
          description: 'Clear the bone-weighted snares rigged along the trail (Thievery, Survival, or Perception DC 17).',
          skill: 'survival',
          dc: 17,
          setFlagOnSuccess: 'ashes_s3_snares_cleared',
          outcomes: {
            criticalSuccess: 'You disarm both the wire-noose and log deadfall silently—and free a silver-scarred wolf cub’s trail marker, proving you are not poachers.',
            success: 'You trip the counterweighted timber safely from cover, clearing the path into the glade.',
            failure: 'A wire snaps loudly under a pine root, echoing across the clearing ahead.',
            criticalFailure: 'The deadfall crashes down behind you, putting every ear in the glade on alert.',
          },
        },
        {
          id: 'hs-s3-wolf-sign',
          label: 'Examine the silver-burned paw tracks',
          description: 'Read why the Shudderwood pack has been driven south toward Lantern Watch.',
          skill: 'nature',
          dc: 16,
          setFlagOnSuccess: 'ashes_s3_poachers_known',
          outcomes: {
            criticalSuccess: 'The werewolves are defending their dens from Whispering Way cultists using cursed bone-totems to harvest pack souls—they may accept a truce if approached with open hands.',
            success: 'The wolves were driven south by bone-totem trappers, not raiding border farms for sport.',
            failure: 'Large lupine prints mingle with iron-shod boots around the clearing rim.',
            criticalFailure: 'Mist obscures the muddy brook bank before you can separate predator from prey.',
          },
        },
        {
          id: 'hs-s3-brook-herbs',
          label: 'Harvest silver-leaf wolfsbane & inspect the poisoned brook',
          description: 'Identify the daemon-taint drifting downstream from the cultist snare camp (Medicine or Nature DC 16).',
          skill: 'medicine',
          dc: 16,
          setFlagOnSuccess: 'ashes_s3_brook_blight_known',
          goldFoundGp: 14,
          outcomes: {
            criticalSuccess: 'You bottle pure Shudderwood antiplague blossoms worth 14 gp and confirm a cacodaemon is tainting the stream ahead.',
            success: 'You gather 14 gp in rare forest medicinal herbs and confirm fiendish blight upstream.',
            failure: 'Cold grey silt muddies the bank before you can salvage intact stems.',
          },
        },
        {
          id: 'hs-s3-third-bridge-ribbon',
          label: 'Recover a scorched Lastwall gold-and-blue muster ribbon snagged in the pines',
          description:
            'Examine a weathered knight’s lance-pennon that spilled from the Whispering Way’s stolen banner-wagon (Society or Religion DC 16).',
          skill: 'society',
          dc: 16,
          setFlagOnSuccess: 'ashes_malrik_clue_1_banner',
          noticesSeedId: 'ashes-seed-malrik-oath',
          outcomes: {
            criticalSuccess:
              'Embroidered in faded Vigil gold thread along the hem: *"Third Sun-Lance · Commander Sir Malrik — Hold Until Dawn, Let None Pass the Sluice."* Strange—that is the oath of a martyr who died saving civilians, not a willing servant of the Tyrant!',
            success:
              'The torn lance-ribbon belongs to **Sir Malrik of the Third Sun-Lance**, bearing his dying vow to hold the Vigil bridge until civilians escaped.',
            failure: 'Mud and pine pitch hide the embroidered regimental lines.',
          },
        },
      ],
      nextLabel: 'Push Past the Snare-Line Outriders',
      nextNodeId: 'ashes-s3-trail-combat',
    },
    'ashes-s3-trail-combat': {
      id: 'ashes-s3-trail-combat',
      type: 'combat',
      title: 'Soul-Trappers on the Brook Trail',
      location: 'Shudderwood Approach Trail',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s3TrailSoulTrappers),
      victoryFlag: 'ashes_s3_trail_cleared',
      victoryNarration:
        'The cacodaemon pops into greasy brimstone mist above the brook. Ahead through the silver-lit trunks, low lupine growls announce you have reached the Silver-Scarred Pack’s clearing.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s3-pack-parley',
    },
    'ashes-s3-pack-parley': {
      id: 'ashes-s3-pack-parley',
      type: 'conversation',
      title: 'Eyes in the Fallen Timber',
      location: 'Shudderwood Clearing · Western Edge',
      backdropUrl: ASHES_BACKDROP_URIS.tamrivenaRoad,
      npcId: 'ashes-npc-varek',
      introNarration:
        'A massive silver-scarred werewolf rises onto a mossy fallen pine beside the trail, low growl vibrating in his chest while dark-robed Whispering Way Bone-Scriveners chant beside the wrecked Lastwall banner-wagon thirty paces east.',
      startTurnId: 'turn-alpha-standoff',
      returnNodeId: 'ashes-s3-clearing-combat',
      nextNodeId: 'ashes-s3-clearing-combat',
      turns: {
        'turn-alpha-standoff': {
          id: 'turn-alpha-standoff',
          speakerName: 'Varek, Silver-Scarred Hunter',
          speakerRole: 'Shudderwood Border Pack Alpha',
          text: '"Silver-carriers from the stone watch—always hunting wolves while bone-men poison our brook with their skull stakes! Give me one reason not to tear through both of you before the moon drops."',
          options: [
            {
              id: 'opt-s3-broker-truce',
              label: 'Lower your silver blades and offer an oath to shatter the Whispering Way bone-totems (Diplomacy DC 18).',
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 'ashes_shudderwood_truce',
              concludesConversation: true,
              outcomes: {
                criticalSuccess: 'Varek studies your steady eyes, barks once to pull his hunters back into the pines, and snarls: "Break those skull-stakes and take your blue-banner chest. The pack owes Lantern Watch safe passage!"',
                success: 'Varek narrows his yellow eyes, then melts back into the timber: "Kill the bone-men first. We will watch from the trees—do not betray my pack."',
                failure: 'Varek snaps his jaws in distrust: "Empty Ustalavic promises! Prove it in blood!"',
                criticalFailure: 'Your raised lantern glints off silver steel; Varek leaps straight into the clearing with a furious howl!',
              },
            },
            {
              id: 'opt-s3-nature-appeal',
              label: 'Point out the blighted soul-mote poisoning the brook and invoke primal balance (Nature DC 18).',
              skill: 'nature',
              dc: 18,
              setsFlag: 'ashes_shudderwood_truce',
              concludesConversation: true,
              outcomes: {
                criticalSuccess: 'Varek nods sharply at the daemon-mote hovering over the water and withdraws his pack cleanly—leaving the cultists exposed.',
                success: 'Recognizing you understand the rot threatening Shudderwood, Varek holds his pack back while you strike the Whispering Way trappers.',
                failure: 'Varek growls that mortals always bring rot behind them and drops into a hunting crouch.',
                criticalFailure: 'The Whispering Way scriveners loose a bolt into the trees, turning the clearing into a three-way melee!',
              },
            },
            {
              id: 'opt-s3-draw-steel',
              label: 'Stand firm and charge straight into the clearing to reclaim the Lastwall banner-case.',
              concludesConversation: true,
              outcomes: {
                success: 'Blades sing in the moonlight as both the Silver-Scarred Hunter and the Whispering Way trappers surge around the wrecked wagon!',
              },
            },
          ],
        },
      },
    },
    'ashes-s3-clearing-combat': {
      id: 'ashes-s3-clearing-combat',
      type: 'combat',
      title: 'Trappers in the Mist-Pines',
      location: 'Shudderwood Mist-Pine Clearing',
      encounter: compileEncounterSpec(ASHES_ACT1_ENCOUNTER_MAP.shudderwoodClearing),
      victoryFlag: 'ashes_s3_clearing_won',
      victoryNarration:
        'With the bone-totems splintered and the soul-trappers broken, you pry open the iron-bound Lastwall banner-case. Beneath the blue-and-gold standards lies a sealed delivery ledger addressed to "Brother Corvus Vael — Sallowfield Hilltop Abbey Chancel."',
      noticesSeedOnVictoryId: 'ashes-seed-abbey-conduit',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s3-debrief',
    },
    'ashes-s3-debrief': {
      id: 'ashes-s3-debrief',
      type: 'debrief',
      title: 'The Traitor Named in Ash',
      location: 'Lantern Watch Chapel-Keep',
      baseSummary:
        'The recovered Lastwall banner-case exposes Brother Corvus Vael as the Whispering Way’s cell handler draining stolen border reliquaries inside Sallowfield Abbey. Advance to Level 4, prepare Ghost Oil and light sources, and move before the alabaster conduit finishes charging.',
      xpAward: 350,
      goldAwardPerPc: 35,
      reputationAward: 1,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 4 — Confession of the False Pharasmin (Act I Finale, Level 4).',
    },
  },
};

export const ASHES_SESSION_4_ABBEY_CLIMAX: SessionModule = {
  id: 'ashes-s04-confession-false-pharasmin',
  schemaVersion: 2,
  sessionNumber: 4,
  title: 'Confession of the False Pharasmin',
  subtitle: 'Act I Finale · Sallowfield Abbey Reliquary Chancel (Level 4)',
  golarionRegion: 'Southern Ustalav · Sallowfield Hilltop Abbey',
  levelRange: { min: 4, max: 4 },
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Ser Halden Kerr & Warden-Confessor Mirela',
  summary:
    'Storm Sallowfield’s hilltop abbey across a grueling 4-combat midnight raid—breaching the outer cloister, flooded refectory, and sacristy courier team without a full rest—before unmasking Brother Corvus Vael at his pulsing alabaster conduit.',
  continuityNotes:
    'Defeating Brother Corvus Vael completes Act I, unlocks Level 5 + Minor Relic Gift 2 (when Consecration Site 1 is active), and points the party toward Lepidstadt and Sir Malrik the Cinder-Sworn.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-lepidstadt-auction',
      title: 'The Lepidstadt Reliquary Manifest',
      hintText:
        'Corvus’s ciphered ledger tracks three sealed Lastwall skull-caskets shipped north to an auction broker in Lepidstadt—countersigned by a fallen knight named Sir Malrik.',
      originSession: 4,
      status: 'seeded',
      triggerFlag: 'ashes_conduit_ledger_claimed',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s4-act1-finale',
      question:
        'Standing in Sallowfield Abbey’s quiet chancel as the green conduit fades and your Reforged Crusader Relics pulse warm against your chests, you now hold proof of a conspiracy stretching from Lepidstadt to Gallowspire. What oath carries your squad past the border into Act II?',
      requiresFlag: 'ashes_corvus_defeated',
      priority: 15,
      dmNote: 'Act I finale reflection anchoring Act II Lepidstadt departure.',
    },
  ],
  startNodeId: 'ashes-s4-abbey-approach',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s4-abbey-approach': {
      id: 'ashes-s4-abbey-approach',
      type: 'exploration',
      title: 'Thresholds of the Defiled Nave',
      location: 'Sallowfield Hilltop Abbey · Outer Vestibule',
      backdropUrl: ASHES_BACKDROP_URIS.sallowfieldAbbey,
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Final preparation inside the sheltered abbey vestibule before confronting Brother Corvus Vael.',
      narration:
        'Sickly emerald radiance pulses behind Sallowfield Abbey’s cracked stained-glass lancets. Inside the outer vestibule, cold necrotic runes shimmer along the flagstones (Gravehall Trap) beside a warded sacristy strongbox.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s4-gravehall-ward',
          label: 'Disrupt the Desecrated Nave Ward (Gravehall Trap hazard)',
          description: 'Trace and ground the inverted Pharasmin runes guarding the abbey entrance (Religion or Thievery DC 19).',
          skill: 'religion',
          dc: 19,
          setFlagOnSuccess: 'ashes_s4_nave_ward_disabled',
          outcomes: {
            criticalSuccess: 'You invert the necrotic siphon silently, starving the nave ward before it can sound an alarm.',
            success: 'With steady hands you break the salt-and-ash circuit, opening a clean entry into the nave.',
            failure: 'A cold shiver runs down the pillars as the ward discharges harmlessly behind your heels—Corvus knows someone is here.',
            criticalFailure: 'Emerald sparks crackle across the doorway, alerting Corvus’s halberdiers inside the chancel.',
          },
        },
        {
          id: 'hs-s4-sacristy-cache',
          label: 'Bypass the Cabal Conduit Lock-Ward on the sacristy chest',
          description: 'Disable the Electric Latch Rune sealing a Pharasmin emergency kit (Thievery or Arcana DC 18).',
          skill: 'thievery',
          dc: 18,
          setFlagOnSuccess: 'ashes_s4_sacristy_opened',
          lootFound: {
            name: 'Healing Potion (Lesser)',
            gpValue: 12,
            equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD',
            description: 'Recovered from Sallowfield Abbey’s locked emergency sacristy cabinet.',
          },
          outcomes: {
            criticalSuccess: 'The brass latch clicks cleanly open, yielding a Lesser Healing Potion and notes confirming a Shadow lurks behind the fluted chancel columns.',
            success: 'You ground the spark-rune and claim the Lesser Healing Potion stowed inside.',
            failure: 'A brief snap of static singes your fingertips, leaving the chest jammed shut.',
            criticalFailure: 'The rune pops loudly with blue sparks, echoing into the nave ahead.',
          },
        },
      ],
      optionalPuzzle: S4_CORVUS_CIPHER_PUZZLE,
      derivedFlags: [
        { requiresAll: ['ashes_s4_cipher_decoded'], setsFlag: 'ashes_seventh_lantern_clue' },
      ],
      nextLabel: 'Breach the Outer Cloister Gate',
      nextNodeId: 'ashes-s4-cloister-combat',
    },
    'ashes-s4-cloister-combat': {
      id: 'ashes-s4-cloister-combat',
      type: 'combat',
      title: 'Cloister Lantern-Pickets',
      location: 'Sallowfield Abbey · Outer Cloister',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s4OuterCloister),
      victoryFlag: 'ashes_s4_cloister_cleared',
      victoryNarration:
        'The skeletal giant crashes across the rain-slicked cobblestones, opening the flooded archway into the abbey’s undercroft refectory.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s4-refectory-combat',
    },
    'ashes-s4-refectory-combat': {
      id: 'ashes-s4-refectory-combat',
      type: 'combat',
      title: 'Stitched Wardens of the Refectory',
      location: 'Sallowfield Abbey · Undercroft Refectory',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s4RefectoryWardens),
      victoryFlag: 'ashes_s4_refectory_cleared',
      victoryNarration:
        'Cold green sparks die in the flooded stone hall. Above the narrow service stair, hurried bootsteps and clinking iron lockboxes echo from the inner sacristy.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s4-sacristy-combat',
    },
    'ashes-s4-sacristy-combat': {
      id: 'ashes-s4-sacristy-combat',
      type: 'combat',
      title: 'Reliquary-Thieves in the Sacristy',
      location: 'Sallowfield Abbey · Inner Sacristy Wing',
      restAvailability: 'none',
      restReason: 'The alabaster conduit beyond the chancel curtain is surging—no time to linger!',
      encounter: compileEncounterSpec(ASHES_ACT1_EXPANDED_ENCOUNTER_MAP.s4SacristyThieves),
      victoryFlag: 'ashes_s4_sacristy_cleared',
      victoryNarration:
        'Evelina’s vampiric courier turns to drifting ash beside the crated Lastwall reliquaries. Emerald lightning pulses through the velvet chancel curtain just ten paces ahead—Brother Corvus Vael is completing the harvest!',
      allowPostCombatRecovery: false,
      nextNodeId: 'ashes-s4-corvus-confrontation',
    },
    'ashes-s4-corvus-confrontation': {
      id: 'ashes-s4-corvus-confrontation',
      type: 'conversation',
      title: 'Confession of the False Pharasmin',
      location: 'Sallowfield Abbey · Sunken Reliquary Chancel',
      backdropUrl: ASHES_BACKDROP_URIS.sallowfieldAbbey,
      npcId: 'ashes-npc-brother-corvus-vael',
      introNarration:
        'Brother Corvus Vael turns smoothly from the glowing green alabaster altar, his silver-embroidered Pharasmin vestments spotless above the shattered oak pews. Beside him, two armored Carrion Watch Halberdiers lower their polearms while the shadows between the six stone columns stretch impossibly tall.',
      startTurnId: 'turn-corvus-mask',
      returnNodeId: 'ashes-s4-abbey-combat',
      nextNodeId: 'ashes-s4-abbey-combat',
      turns: {
        'turn-corvus-mask': {
          id: 'turn-corvus-mask',
          speakerName: 'Brother Corvus Vael',
          speakerRole: 'Whispering Way Cell Handler (False Priest)',
          text: '"Ah—Lantern Watch’s earnest volunteers. Come to witness a miracle? For five years the Knights of Lastwall hoarded their dead saints’ sparks in dusty velvet boxes while the Gravelands grew stronger. We merely harvest that wasted vitality for the Second Fire. Lay down your little keepsakes and you may leave alive."',
          options: [
            {
              id: 'opt-s4-expose-lies',
              label: 'Throw down the Shudderwood ledger and denounce his heresy in Pharasma’s name (Religion or Intimidation DC 19).',
              skill: 'religion',
              dc: 19,
              setsFlag: 'ashes_s4_corvus_rattled',
              concludesConversation: true,
              outcomes: {
                criticalSuccess: 'Corvus’s clinical smile cracks as your Relics flare gold in answer—his ritual focus falters just as steel is drawn!',
                success: 'His eyes narrow at the sight of his stolen banner-case manifest: "So the wolves failed me. No matter—the Shade will snuff your lanterns."',
                failure: 'Corvus laughs softly and raises his inverted spiral staff: "Sermons will not cool the conduit."',
                criticalFailure: 'Corvus signals sharply, sending his Lantern-Snuffing Shade gliding down the chancel steps!',
              },
            },
            {
              id: 'opt-s4-strike-first',
              label: '"Your harvest ends here, Corvus. Shatter the conduit!"',
              concludesConversation: true,
              outcomes: {
                success: 'Green lightning spiders across the flagstones as Corvus’s halberdiers lock shields across the chancel stairs!',
              },
            },
          ],
        },
      },
    },
    'ashes-s4-abbey-combat': {
      id: 'ashes-s4-abbey-combat',
      type: 'combat',
      title: 'The False Pharasmin’s Crucible',
      location: 'Sallowfield Abbey Reliquary Chancel',
      encounter: compileEncounterSpec(ASHES_ACT1_ENCOUNTER_MAP.abbeyReliquaryClimax),
      victoryFlag: 'ashes_corvus_defeated',
      victoryNarration:
        'Brother Corvus Vael collapses across the cracked chancel stairs as the emerald glow drains out of the alabaster altar. Inside his iron-bound satchel rests the Caliphas Conduit Ledger—naming an auction of three stolen Lastwall skull-caskets in Lepidstadt and bearing the charred wax crest of Sir Malrik the Cinder-Sworn.',
      noticesSeedOnVictoryId: 'ashes-seed-lepidstadt-auction',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s4-act1-downtime',
    },
    [S4_ACT1_DOWNTIME.id]: S4_ACT1_DOWNTIME,
    'ashes-s4-debrief': {
      id: 'ashes-s4-debrief',
      type: 'debrief',
      title: 'Act I Complete · Lanterns Hold the Ridge',
      location: 'Lantern Watch Chapel-Keep',
      baseSummary:
        'The Whispering Way’s southern border cell is broken, Sallowfield Abbey’s stolen reliquary sparks are returned to Warden-Confessor Mirela, and Lady Ilona Dracov can no longer ignore the cabal’s reach. Advance to Level 5 and awaken each hero’s second Minor Crusader Relic Gift before riding north to Lepidstadt!',
      xpAward: 300,
      goldAwardPerPc: 60,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Act II — Counties of Lantern & Fog (Session 5: The Lepidstadt Reliquary Auction, Level 5).',
    },
  },
};

export const ASHES_ACT1_SESSIONS: readonly SessionModule[] = [
  ASHES_SESSION_0_MUSTER,
  ASHES_SESSION_1_SALT_CART,
  ASHES_SESSION_2_SALLOWFIELD,
  ASHES_SESSION_3_SHUDDERWOOD,
  ASHES_SESSION_4_ABBEY_CLIMAX,
];
