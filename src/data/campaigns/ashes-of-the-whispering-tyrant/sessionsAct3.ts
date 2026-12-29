import { ASHES_BACKDROP_URIS } from './artMetadata';
import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { ASHES_ACTS2TO4_ENCOUNTER_MAP } from './encountersActs2to4';
import { ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP } from './encountersActs2to3Expanded';
import {
  S10_FOG_CURRENT_CHASE,
  S10_NIRMATHI_INFLUENCE,
  S11_MAP_TRIANGULATION,
  S12_ACT3_DOWNTIME,
  S12_BRIDGE_RECON,
  S9_ASH_SQUALL_CHASE,
  S9_CAIRN_MUSTER,
  S9_FORWARD_CAMP_DOWNTIME,
} from './nonCombatAct3';
import { S12_MALRIK_ASH_FUNERAL } from './crossActMysteries';

/**
 * Playable Act III chapters (Sessions 9-12, Levels 8-10) for
 * Ashes of the Whispering Tyrant: The Broken Crusader Road.
 */

export const ASHES_SESSION_9_CROSSING_ASH_MARK: SessionModule = {
  id: 'ashes-s09-crossing-the-ash-mark',
  schemaVersion: 2,
  sessionNumber: 9,
  title: 'Crossing the Ash-Mark',
  subtitle: 'Act III, Chapter 1 · Entering the Eastern Gravelands (Level 8)',
  golarionRegion: 'Eastern Gravelands · Old Crusader Road',
  levelRange: { min: 8, max: 8 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Lead a consecrated supply column past the scorched border cairns across a 3-combat Gravelands border march and ash-squall convoy chase: repel ash-cairn nightmare outriders, race the burying storm, survive a withered milestone ambush, overthrow the Cenotaph-Breaker Herexen at the ruined way-abbey, and dig in for your first night on Gravelands soil.',
  continuityNotes:
    'Establishes Lantern Watch’s first forward foothold inside the Gravelands (`ashes_gravelands_foothold`), advances the party cleanly to Level 9, and sets the marching doctrine and convoy integrity carried into the Fangwood river crossing.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-fangwood-blockade',
      title: 'Plague-Skiffs on the Fangwood Ford',
      hintText:
        'Charred dispatch slats found on the Cenotaph-Breaker warn that Whispering Way totenmaskes have infiltrated the western Fangwood reed-camps ahead of Ranger-Captain Brynn Thornhollow’s patrol.',
      originSession: 9,
      status: 'seeded',
      triggerFlag: 'ashes_gravelands_foothold',
    },
    {
      id: 'ashes-seed-malrik-ash-oath',
      title: 'Sir Malrik’s Watch-Bridge Vigil',
      hintText:
        'The inverted cenotaph at the way-abbey bears the scratched gauntlet-seal of Sir Malrik the Cinder-Sworn—once Ser Halden Kerr’s own shield-brother before the fall of Vigil.',
      originSession: 9,
      status: 'seeded',
      triggerFlag: 'ashes_s9_banner_planted',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s9-first-camp',
      question:
        'Your blue-and-amber lantern standard now flies east of the Ash-Mark for the first time since Vigil fell. Did your squad cross to reclaim a dead kingdom, or to build a shield strong enough to save the living?',
      requiresFlag: 'ashes_gravelands_foothold',
      priority: 12,
      dmNote: 'Establishes the party’s Act III ideological stance entering the Gravelands proper.',
    },
    {
      id: 'refl-s9-convoy-intact',
      question:
        'Every single consecrated salt-wagon rolled through the ash-squall intact under your escort. How did seeing Ustalavic carters hold firm in the deadlands change your faith in the coalition?',
      requiresFlag: 'ashes_s9_convoy_intact',
      priority: 10,
      dmNote: 'Rewards winning the S9 Ash-Squall Convoy Chase.',
    },
  ],
  startNodeId: 'ashes-s9-cairn-muster',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S9_CAIRN_MUSTER.id]: S9_CAIRN_MUSTER,
    'ashes-s9-abbey-approach': {
      id: 'ashes-s9-abbey-approach',
      type: 'exploration',
      title: 'Past the Scorched Border Cairns',
      location: 'Eastern Gravelands · Ash-Mark Cloister',
      backdropUrl: ASHES_BACKDROP_URIS.ashmarkFerry,
      restAvailability: 'short_only',
      narration:
        'Grey ash drifts like dry snow across the cracked cobblestones of the Old Crusader Road. Ahead, an inverted Lastwall cenotaph stands beside a cloister wall studded with bone-needle ports (Poisoned Dart Gallery).',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s9-dart-gallery',
          label: 'Jam the Ash-Mark Bone-Needle Corridor (Poisoned Dart Gallery hazard)',
          description: 'Disable the pressure flagstones along the cloister approach (Thievery or Crafting DC 24).',
          skill: 'thievery',
          dc: 24,
          setFlagOnSuccess: 'ashes_s9_darts_disabled',
          outcomes: {
            criticalSuccess: 'You wedge iron spikes under the pressure plates, securing safe crossing for the entire supply column.',
            success: 'You jam the needle trigger bar cleanly before the carts roll forward.',
            failure: 'A volley of brittle bone-needles clatters off the wagon shields as you push through.',
            criticalFailure: 'The trap snaps loudly, drawing the Herexen and Ash-Wraiths straight onto the road!',
          },
        },
        {
          id: 'hs-s9-right-cenotaph',
          label: 'Right the inverted Lastwall border cenotaph',
          description: 'Cleanse the scorched Ozem way-stone to calm the ash-wind along the supply road (Religion DC 24).',
          skill: 'religion',
          dc: 24,
          setFlagOnSuccess: 'ashes_s9_cenotaph_righted',
          outcomes: {
            criticalSuccess: 'A clean chime echoes off the granite as grey ash parts around the column’s wagons.',
            success: 'The inverted rune dims and fades beneath consecrated salt.',
            failure: 'Cold grit stings your gloves as the stone stays stubbornly dark.',
          },
        },
        {
          id: 'hs-s9-nightmare-tracks',
          label: 'Track flaming hoof-prints circling the milestones',
          description: 'Anticipate the undead outriders shadowing the forward column (Survival or Nature DC 24).',
          skill: 'survival',
          dc: 24,
          setFlagOnSuccess: 'ashes_s9_riders_spotted',
          outcomes: {
            criticalSuccess: 'You spot smoking hoof-prints looping behind the cairn ridge—catching the Ash-Cairn Bone-Outriders before they can strike your rear wagons!',
            success: 'You read the circling hoof-tracks and warn the wagon drivers in time.',
            failure: 'Blowing ash fills the tracks faster than you can measure their stride.',
          },
        },
      ],
      nextLabel: 'Break the Ash-Cairn Outriders',
      nextNodeId: 'ashes-s9-cairn-combat',
    },
    'ashes-s9-cairn-combat': {
      id: 'ashes-s9-cairn-combat',
      type: 'combat',
      title: 'Ash-Cairn Bone-Outriders',
      location: 'Eastern Gravelands · Border Cairns',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s9CairnOutriders),
      victoryFlag: 'ashes_s9_cairn_cleared',
      victoryNarration:
        'Smoking hoofprints fade into the grey ash as the wagons cross into the deadlands proper—just as a howling ash-squall sweeps down from the Gallowspire ridge to blind the road ahead!',
      allowPostCombatRecovery: true,
      nextNodeId: S9_ASH_SQUALL_CHASE.id,
    },
    [S9_ASH_SQUALL_CHASE.id]: S9_ASH_SQUALL_CHASE,
    'ashes-s9-milestone-combat': {
      id: 'ashes-s9-milestone-combat',
      type: 'combat',
      title: 'Withered Milestone Ambush',
      location: 'Old Crusader Road · Shattered Way-Cross',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s9WitheredMilestone),
      victoryFlag: 'ashes_s9_milestone_cleared',
      victoryNarration:
        'The hungry ghost shrieks into nothingness and the road ahead opens onto the ruined roadside abbey where the Cenotaph-Breaker awaits.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s9-abbey-combat',
    },
    'ashes-s9-abbey-combat': {
      id: 'ashes-s9-abbey-combat',
      type: 'combat',
      title: 'Roadside Abbey Beyond the Ash-Mark',
      location: 'Eastern Gravelands · Ruined Way-Abbey',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.ashMarkAbbey),
      victoryFlag: 'ashes_gravelands_foothold',
      victoryNarration:
        'The Herexen’s inverted icon shatters across the flagstones as your vanguard raises the first blue-and-amber banner on Gravelands soil since the fall of Vigil.',
      allowPostCombatRecovery: true,
      nextNodeId: S9_FORWARD_CAMP_DOWNTIME.id,
    },
    [S9_FORWARD_CAMP_DOWNTIME.id]: S9_FORWARD_CAMP_DOWNTIME,
    'ashes-s9-debrief': {
      id: 'ashes-s9-debrief',
      type: 'debrief',
      title: 'Foothold Beyond the Cairn',
      location: 'Ash-Mark Forward Camp',
      baseSummary:
        'Ser Halden’s supply column digs in behind consecrated stakes at the ruined way-abbey. Advance to Level 9—and prepare to awaken each hero’s Secondary Crusader Relic Aspect once the Fangwood ford is opened!',
      xpAward: 500,
      goldAwardPerPc: 220,
      setsFlag: 'ashes_gravelands_foothold',
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 10 — The Pestilent Ferry (Side · Nirmathi Alliance, Level 9).',
    },
  },
};

export const ASHES_SESSION_10_PESTILENT_FERRY: SessionModule = {
  id: 'ashes-s10-the-pestilent-ferry',
  schemaVersion: 2,
  sessionNumber: 10,
  title: 'The Pestilent Ferry',
  subtitle: 'Act III, Chapter 2 (Side) · Fangwood Ford & Secondary Relic Milestone (Level 9)',
  golarionRegion: 'Fangwood River Ford · Nirmathas Border',
  levelRange: { min: 9, max: 9 },
  advancementXp: 500,
  downtimeDays: 3,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Force the fogbound Fangwood river crossing across a 3-combat relief run—unmasking dockside totenmaske impostors, repelling mid-current black-skiff boarders, and breaking the Leukodaemon blockade—to link Nirmathi rangers and unlock Level 9 Secondary Relics.',
  continuityNotes:
    'Clearing the ford grants `ashes_nirmathas_allied` and `ashes_relic_tier_l9` (unlocking Secondary Relic Aspect awakening when 2+ Consecration Sites are purified).',
  foreshadowingSeeds: [],
  startNodeId: 'ashes-s10-nirmathi-influence',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S10_NIRMATHI_INFLUENCE.id]: S10_NIRMATHI_INFLUENCE,
    'ashes-s10-dockside-combat': {
      id: 'ashes-s10-dockside-combat',
      type: 'combat',
      title: 'Fog-Bank Plague-Callers',
      location: 'Fangwood River Ford · Western Reed Bank',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s10DocksideCallers),
      victoryFlag: 'ashes_s10_dockside_cleared',
      victoryNarration:
        'The false scouts collapse back into hollow bone-masks among the reeds, letting your squad shove the timber ferry barge out into the cold current.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s10-boarding-combat',
    },
    'ashes-s10-boarding-combat': {
      id: 'ashes-s10-boarding-combat',
      type: 'combat',
      title: 'Mid-Current Barge Boarders',
      location: 'Fangwood River · Grappled Ferry Barge',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s10RiverBoarding),
      victoryFlag: 'ashes_s10_boarding_cleared',
      victoryNarration:
        'You chop the iron grappling lines and kick the empty black skiff adrift—just as the frayed ferry cable snaps and the roaring mid-river rapids seize the barge!',
      allowPostCombatRecovery: false,
      nextNodeId: 'ashes-s10-fog-current-chase',
    },
    [S10_FOG_CURRENT_CHASE.id]: S10_FOG_CURRENT_CHASE,
    'ashes-s10-ford-combat': {
      id: 'ashes-s10-ford-combat',
      type: 'combat',
      title: 'Blockade at the Fangwood Ford',
      location: 'Fangwood River Ford',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.pestilentFerry),
      victoryFlag: 'ashes_nirmathas_allied',
      victoryNarration:
        'As the Pestilent Ash-Herald tumbles into the rushing current, green-cloaked Nirmathi rangers signal from the opposite pines with mirrored horns. Consecrated river water runs clear once more, and your Relics hum with a second harmonic Aspect.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s10-debrief',
    },
    'ashes-s10-debrief': {
      id: 'ashes-s10-debrief',
      type: 'debrief',
      title: 'Nirmathi Supply Line Linked',
      location: 'Fangwood Ford Camp',
      baseSummary:
        'Nirmathi rangers pledge scouts and herbal antiplague supplies to Lantern Watch. Heroes at Level 9+ with 2 Consecration Sites may now awaken their Secondary Crusader Relic Aspect before raiding the buried Ozem archive.',
      xpAward: 450,
      goldAwardPerPc: 240,
      reputationAward: 1,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 11 — Archive of the Sanguine Ledger (Level 9).',
    },
  },
};

export const ASHES_SESSION_11_SANGUINE_ARCHIVE: SessionModule = {
  id: 'ashes-s11-archive-sanguine-ledger',
  schemaVersion: 2,
  sessionNumber: 11,
  title: 'Archive of the Sanguine Ledger',
  subtitle: 'Act III, Chapter 3 · Buried Ozem Command Vault (Level 9)',
  golarionRegion: 'Gravelands · Buried Ozem Command Vault',
  levelRange: { min: 9, max: 9 },
  advancementXp: 500,
  downtimeDays: 3,
  ventureCaptain: 'Warden-Confessor Mirela Vance',
  summary:
    'Delve through a buried Lastwall tactical vault across a 4-combat dungeon crawl—fighting ash-buried cloister sentries, nightmare map-stack shadows, inner cipher wardens, and the Vampire Mastermind archivist—to recover the Radiant Fire containment blueprints.',
  continuityNotes:
    'Recovering `ashes_containment_blueprints_found` equips Warden Mirela to decode Gallowspire’s Resonance Crucible; triangulating the coffer reveals Fivefold Seal-Chord Tone III (Ash) and the Third Sun-Lance evacuation roll.',
  foreshadowingSeeds: [],
  reflectionQuestions: [
    {
      id: 'refl-s11-malrik-survivors',
      question:
        'Four hundred Vigil citizens walked out alive because Sir Malrik held the Broken Bridge until his breath gave out—yet the Whispering Way left him convinced he died for nothing. Will you carry that truth to his face on the center pier?',
      requiresFlag: 'ashes_malrik_clue_3_oath_scroll',
      priority: 15,
      dmNote: 'Builds directly into the Session 12 Sir Malrik Redemption Reckoning.',
    },
  ],
  startNodeId: 'ashes-s11-cloister-combat',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s11-cloister-combat': {
      id: 'ashes-s11-cloister-combat',
      type: 'combat',
      title: 'Ash-Buried Cloister Sentries',
      location: 'Buried Ozem Vault · Sunken Courtyard',
      restAvailability: 'full',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s11OuterScriptorium),
      victoryFlag: 'ashes_s11_cloister_cleared',
      victoryNarration:
        'The blighted reaper-tree splinters beside the bronze vault doors, opening the descending stair into the crimson-sealed archive.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s11-vault-threshold',
    },
    'ashes-s11-vault-threshold': {
      id: 'ashes-s11-vault-threshold',
      type: 'exploration',
      title: 'The Crimson-Sealed Archive',
      location: 'Buried Ozem Vault · Entry Hall',
      backdropUrl: ASHES_BACKDROP_URIS.ashmarkFerry,
      restAvailability: 'short_only',
      narration:
        'Ash-buried bronze doors open onto tiered map-racks carved with Lastwall heraldry. A whispering haze of violent hunger curls from the archway (Bloodthirsty Urge haunt).',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s11-bloodthirsty-urge',
          label: 'Purge the Sanguine Archive Madness-Haunt (Bloodthirsty Urge hazard)',
          description: 'Steady your squad’s minds and break the vampiric compulsion haunt (Religion or Occultism DC 26).',
          skill: 'religion',
          dc: 26,
          setFlagOnSuccess: 'ashes_s11_haunt_purged',
          outcomes: {
            criticalSuccess: 'Your Crusader Relics blaze bright silver, banishing the compulsion cleanly before battle begins.',
            success: 'You shatter the cursed blood-vial tucked in the lintel, calming the vault air.',
            failure: 'A flash of crimson rage rattles the party before you regain composure.',
            criticalFailure: 'The haunt’s shriek alerts the Vampire Mastermind waiting beside the blueprint dais!',
          },
        },
        {
          id: 'hs-s11-ozem-seals',
          label: 'Check the surviving Lastwall brass door-tallies',
          description: 'Read which vault stacks remained sealed when Vigil fell (Society or Crafting DC 25).',
          skill: 'society',
          dc: 25,
          setFlagOnSuccess: 'ashes_s11_tallies_read',
          outcomes: {
            criticalSuccess: 'The brass tallies show the central tactical survey table still holds an unopened Ozem reserve coffer!',
            success: 'The bronze inventory points straight toward the tactical map-stacks ahead.',
            failure: 'Soot blurs the stamped archive numbers.',
          },
        },
      ],
      nextLabel: 'Push Into the Tactical Map-Stacks',
      nextNodeId: 'ashes-s11-stacks-combat',
    },
    'ashes-s11-stacks-combat': {
      id: 'ashes-s11-stacks-combat',
      type: 'combat',
      title: 'Shadows of the Map-Stacks',
      location: 'Buried Ozem Vault · Tactical Map Hall',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s11WhisperingStacks),
      victoryFlag: 'ashes_s11_stacks_cleared',
      victoryNarration:
        'The waking nightmare unravels between the bronze scroll-racks, leaving the great slate watchtower survey table clear before the cipher antechamber.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s11-map-triangulation',
    },
    [S11_MAP_TRIANGULATION.id]: S11_MAP_TRIANGULATION,
    'ashes-s11-wardens-combat': {
      id: 'ashes-s11-wardens-combat',
      type: 'combat',
      title: 'Wardens of the Sealed Cylinder',
      location: 'Buried Ozem Vault · Cipher Antechamber',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s11InkVaultWardens),
      victoryFlag: 'ashes_s11_wardens_cleared',
      victoryNarration:
        'The bone prophet’s staff clatters across the vault tiles. Beyond the cracked seal-door waits the Vampire Mastermind clutching Vigil’s containment cylinder!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s11-archive-combat',
    },
    'ashes-s11-archive-combat': {
      id: 'ashes-s11-archive-combat',
      type: 'combat',
      title: 'Vault of the Sanguine Ledger',
      location: 'Buried Ozem Command Vault',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.sanguineArchive),
      victoryFlag: 'ashes_containment_blueprints_found',
      victoryNarration:
        'With the Archivist reduced to pale mist, you unroll the lead-lined cylinder holding Vigil’s original Radiant Fire containment blueprints—revealing that the Pale Regent is inverting five consecrated relay nodes into a second detonation engine.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s11-debrief',
    },
    'ashes-s11-debrief': {
      id: 'ashes-s11-debrief',
      type: 'debrief',
      title: 'Blueprints of the Second Fire',
      location: 'Ash-Mark Forward Camp',
      baseSummary:
        'Warden-Confessor Mirela confirms the truth: every Consecration Site you reclaim directly strips power from Gallowspire’s crucible. Advance to Level 10—Sir Malrik the Cinder-Sworn awaits on the Broken Bridge to Vigil!',
      xpAward: 500,
      goldAwardPerPc: 280,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 12 — Sir Malrik the Cinder-Sworn (Act III Finale · Consecration Site 3, Level 10).',
    },
  },
};

export const ASHES_SESSION_12_SIR_MALRIK: SessionModule = {
  id: 'ashes-s12-sir-malrik-cinder-sworn',
  schemaVersion: 2,
  sessionNumber: 12,
  title: 'Sir Malrik the Cinder-Sworn',
  subtitle: 'Act III Finale · Broken Crusader Bridge & Consecration Site 3 (Level 10)',
  golarionRegion: 'Eastern Gravelands · Broken Bridge to Vigil',
  levelRange: { min: 10, max: 10 },
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Assault the fortified Broken Crusader Bridge across a 4-combat Act III climax—clearing abutment pickets, scorched-span hell hounds, and Malrik’s cinder-oath vanguard—before parleying with and unmaking Sir Malrik to reclaim Consecration Site 3.',
  continuityNotes:
    'Defeating or redeeming Sir Malrik (`ashes_malrik_unmade`) and purifying Consecration Site 3 (`ashes_consecration_site_3`) opens the central road into the Ruins of Vigil for Act IV. Redeeming him grants the Purged Third Bridge Standard (`ashes_s12_malrik_banner_claimed`), unlocking a secret Act IV Hub Lead and Underground Sluice Flank in Session 13.',
  foreshadowingSeeds: [
    {
      id: 'ashes-seed-third-bridge-remnant',
      title: 'The Phantom Garrison Beneath Monument Row',
      hintText:
        'With his dying words, redeemed Sir Malrik urged you to carry his sun-gold Third Bridge Standard into ruined Vigil so his lingering company can finally be relieved from watch.',
      originSession: 12,
      status: 'seeded',
      triggerFlag: 'ashes_s12_malrik_banner_claimed',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s12-malrik-redeemed',
      question:
        'Instead of shattering a fallen paladin with steel, you proved his sacrifice saved four hundred lives and freed him from the cabal’s soul-rivet. How does carrying Sir Malrik’s sun-gold Third Bridge Standard change what it means to walk into ruined Vigil?',
      requiresFlag: 'ashes_s12_malrik_redeemed',
      priority: 17,
      dmNote: 'Celebrates the cross-act Act I–III Sir Malrik redemption arc.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 'ashes-s12-malrik-parley',
      defaultTargetId: 'ashes-s12-bridge-combat',
      targetNodeId: 'ashes-s12-malrik-ash-funeral',
      requiresFlag: 'ashes_s12_malrik_redeemed',
      label: 'Unbind Sir Malrik’s False Soul-Rivet & Hold the Ash-Funeral of the Third Sun-Lance (160 XP)',
      xpReward: 160,
    },
  ],
  startNodeId: 'ashes-s12-bridge-recon',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S12_BRIDGE_RECON.id]: S12_BRIDGE_RECON,
    'ashes-s12-abutment-combat': {
      id: 'ashes-s12-abutment-combat',
      type: 'combat',
      title: 'Abutment Ash-Pickets',
      location: 'Broken Bridge to Vigil · Western Barricade',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s12SouthAbutment),
      victoryFlag: 'ashes_s12_abutment_cleared',
      victoryNarration:
        'You seize the scorched western bridgehead as violet sparks flare further out across the shattered stone span.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s12-span-combat',
    },
    'ashes-s12-span-combat': {
      id: 'ashes-s12-span-combat',
      type: 'combat',
      title: 'Hounds of the Scorched Span',
      location: 'Broken Bridge to Vigil · Timber Crossing Ribs',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s12ShatteredSpan),
      victoryFlag: 'ashes_s12_span_cleared',
      victoryNarration:
        'The cinder-hounds topple into the fog-filled gorge below, clearing the narrow timber planks up to the inner barricade.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s12-vanguard-combat',
    },
    'ashes-s12-vanguard-combat': {
      id: 'ashes-s12-vanguard-combat',
      type: 'combat',
      title: 'Malrik’s Cinder-Oath Vanguard',
      location: 'Broken Bridge to Vigil · Inner Barricade',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP.s12CinderVanguard),
      victoryFlag: 'ashes_s12_vanguard_cleared',
      victoryNarration:
        'The rotting gorge-dragon crashes off the broken parapet. Beyond the final burning crater, Sir Malrik the Cinder-Sworn plants his greatsword and waits.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s12-malrik-parley',
    },
    'ashes-s12-malrik-parley': {
      id: 'ashes-s12-malrik-parley',
      type: 'conversation',
      title: 'Oath of the Scorched Span',
      location: 'Broken Bridge to Vigil · Center Pier',
      backdropUrl: ASHES_BACKDROP_URIS.brokenBridge,
      npcId: 'ashes-npc-sir-malrik',
      restAvailability: 'short_only',
      introNarration:
        'Violet sparks drift over a mist-filled chasm as Sir Malrik the Cinder-Sworn plants his greatsword in the cracked center pier. Scorched Lastwall heraldry still clings to his cursed plate.',
      startTurnId: 'turn-malrik-challenge',
      returnNodeId: 'ashes-s12-bridge-combat',
      nextNodeId: 'ashes-s12-bridge-combat',
      turns: {
        'turn-malrik-challenge': {
          id: 'turn-malrik-challenge',
          speakerName: 'Sir Malrik the Cinder-Sworn',
          speakerRole: 'Fallen Ozem Graveknight',
          text: '"Those relics on your belts once belonged to knights who believed gold banners could stop the Radiant Fire. We died holding this bridge while the world watched! Turn back to Lantern Watch, or test your oaths against mine."',
          options: [
            {
              id: 'opt-s12-present-truth',
              label: 'Hold up the Third Sun-Lance proof gathered across Ustalav and the Gravelands—his true oath, the four hundred survivors, and the Whispering Way’s false soul-rivet!',
              tone: 'Redemptive',
              requiresFlag: 'ashes_malrik_truth_pieced',
              nextTurnId: 'turn-malrik-truth',
              outcomes: {
                success:
                  'Violet fire freezes motionless along Sir Malrik’s gauntlets. For the first time in years, the Graveknight’s greatsword drops an inch toward the stone: "…Four hundred? No—the Lich told me the entire eastern gate burned before dawn…"',
              },
            },
            {
              id: 'opt-s12-invoke-oath',
              label: 'Invoke the true Ozem Vigil-Oath and remind him why Vigil stood (Religion or Diplomacy DC 27).',
              skill: 'religion',
              dc: 27,
              setsFlag: 'ashes_s12_malrik_shaken',
              concludesConversation: true,
              outcomes: {
                criticalSuccess: 'A flicker of the knight he once was breaks through Malrik’s helm-slit—his voice cracks as he whispers, "Then break my anchor on the far pier, if you truly carry Vigil’s light."',
                success: 'Malrik hesitates a heartbeat beneath his violet flames before raising his blade in salute.',
                failure: 'Malrik laughs coldly: "Empty words from people who never saw the sky turn green."',
                criticalFailure: 'Violet lightning erupts along Malrik’s armor as he signals the Ghost Mage to open fire!',
              },
            },
            {
              id: 'opt-s12-charge-bridge',
              label: '"We carry the light you abandoned, Malrik. Cross the span!"',
              concludesConversation: true,
              outcomes: {
                success: 'Steel rings across the shattered stone arch as Malrik’s bridge-guard surges into position!',
              },
            },
          ],
        },
        'turn-malrik-truth': {
          id: 'turn-malrik-truth',
          speakerName: 'Sir Malrik of the Third Sun-Lance',
          speakerRole: 'Bound Ozem Commander · Fighting the Soul-Rivet',
          text: '"Stop—my chest burns! Every time I remember their faces crossing the sluice, the violet iron bolted over my heart screams that I failed them!" He staggers backward against the bridge-chapel pier, clutching his smoking breastplate. "If you truly hold Vigil’s light, Wardens—speak my watch-relief and help me wrench this cursed rivet free before the Lich drags me under again!"',
          options: [
            {
              id: 'opt-s12-break-rivet-diplomacy',
              label: 'Call out the names from the Evacuation Roll and command his watch relieved in Lastwall’s name! (Diplomacy DC 28)',
              tone: 'Redemptive',
              skill: 'diplomacy',
              dc: 28,
              setsFlag: 'ashes_s12_malrik_redeemed',
              concludesConversation: true,
              choice: {
                id: 'ashes_s12_malrik_fate',
                value: 'redeemed',
                scope: 'party',
                summary: 'The squad broke Sir Malrik’s false soul-rivet with cross-act proof of the 400 Vigil citizens he saved, freeing him in an honored Ash-Funeral.',
                traits: ['redemptive', 'merciful'],
                dmHook: 'Unlocks the Purged Third Bridge Standard, Secret S13 Hub Lead, Underground Sluice Flank, and S22 Third Bridge Assault Banner.',
              },
              outcomes: {
                criticalSuccess:
                  'Your Relics blaze warm sunrise gold as Sir Malrik roars in triumph and tears the violet soul-rivet straight out of his own breastplate!',
                success:
                  'With trembling iron fingers, Sir Malrik shatters the necromantic rivet against the chapel pier and kneels cleanly in peace!',
                failure:
                  'Violet lightning surges violently through the rivet—overwhelming Malrik’s mind and forcing him to raise his greatsword with an anguished cry!',
              },
            },
            {
              id: 'opt-s12-break-rivet-religion',
              label: 'Channel your awakened Crusader Relics straight into the violet soul-rivet to burn the necromancy away! (Religion DC 28)',
              tone: 'Sacred',
              skill: 'religion',
              dc: 28,
              setsFlag: 'ashes_s12_malrik_redeemed',
              concludesConversation: true,
              choice: {
                id: 'ashes_s12_malrik_fate',
                value: 'redeemed',
                scope: 'party',
                summary: 'The squad shattered Sir Malrik’s necromantic soul-rivet with consecrated Relic light, granting the Third Sun-Lance commander an honored Ash-Funeral.',
                traits: ['sacred', 'redemptive'],
                dmHook: 'Unlocks the Purged Third Bridge Standard, Secret S13 Hub Lead, Underground Sluice Flank, and S22 Third Bridge Assault Banner.',
              },
              outcomes: {
                criticalSuccess:
                  'Blinding Pharasmin light splits the violet iron bolt in two! Sir Malrik drops to one knee, finally free of Tar-Baphon’s leash!',
                success:
                  'Consecrated flame dissolves the false soul-rivet cleanly, letting Sir Malrik lay down his sword in peace!',
                failure:
                  'The cursed rivet erupts in blinding violet sparks, locking Sir Malrik back into battle fury!',
              },
            },
            {
              id: 'opt-s12-refuse-redemption',
              label: '"Carrion Hill’s captive smiths still bleed under your name, Malrik. Only clean steel settles this debt!"',
              tone: 'Unyielding',
              concludesConversation: true,
              choice: {
                id: 'ashes_s12_malrik_fate',
                value: 'slain_in_combat',
                scope: 'party',
                summary: 'The squad judged Sir Malrik accountable for Carrion Hill and chose to unmake him by steel on the Broken Bridge.',
                traits: ['unyielding', 'grim'],
              },
              outcomes: {
                success: 'Malrik bows his visored head once in grim acceptance and raises his greatsword: "Then strike true, Wardens!"',
              },
            },
          ],
        },
      },
    },
    [S12_MALRIK_ASH_FUNERAL.id]: S12_MALRIK_ASH_FUNERAL,
    'ashes-s12-bridge-combat': {
      id: 'ashes-s12-bridge-combat',
      type: 'combat',
      title: 'Sir Malrik on the Broken Bridge to Vigil',
      location: 'Broken Crusader Bridge to Vigil',
      encounter: compileEncounterSpec(ASHES_ACTS2TO4_ENCOUNTER_MAP.malrikBrokenBridge),
      victoryFlag: 'ashes_malrik_unmade',
      victoryNarration:
        'As Malrik’s cursed breastplate splits open, the violet embers fade into quiet grey ash and the eastern bridge-chapel erupts in steady golden warmth—Consecration Site 3 is reclaimed! Ahead through the parting mist rise the shattered towers of Vigil.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s12-act3-downtime',
    },
    [S12_ACT3_DOWNTIME.id]: S12_ACT3_DOWNTIME,
    'ashes-s12-debrief': {
      id: 'ashes-s12-debrief',
      type: 'debrief',
      title: 'Act III Complete · The Road to Vigil Lies Open',
      location: 'Vigil Road Bridge-Chapel of Ozem',
      baseSummary:
        'With Sir Malrik laid to permanent rest and Consecration Site 3 shining across the eastern Gravelands, Lantern Watch’s banners project a safe muster corridor straight to the walls of ruined Vigil. Advance to Level 11 for Act IV!',
      xpAward: 650,
      goldAwardPerPc: 350,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Act IV — Choirs of the Shattered Wall (Session 13: Street of Broken Banners, Level 11).',
    },
  },
};

export const ASHES_ACT3_SESSIONS: readonly SessionModule[] = [
  ASHES_SESSION_9_CROSSING_ASH_MARK,
  ASHES_SESSION_10_PESTILENT_FERRY,
  ASHES_SESSION_11_SANGUINE_ARCHIVE,
  ASHES_SESSION_12_SIR_MALRIK,
];
