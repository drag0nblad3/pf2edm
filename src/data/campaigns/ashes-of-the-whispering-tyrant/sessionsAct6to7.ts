import { ASHES_BACKDROP_URIS } from './artMetadata';
import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { ASHES_ACTS5TO7_ENCOUNTER_MAP } from './encountersActs5to7';
import { ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP } from './encountersActs5to7Expanded';
import {
  S20_COALITION_COUNCIL,
  S21_TROPHY_INFILTRATION,
  S22_ASSAULT_BRIEFING,
  S22_ECLIPSE_CHASE,
  S23_EVE_DOWNTIME,
  S23_VAULT_APPROACH,
  S24_CRUCIBLE_THRESHOLD,
  S24_EPILOGUE_DAWN,
} from './nonCombatAct6to7';
import { S24_HARMONIC_BREACH } from './crossActMysteries';

/**
 * Playable Act VI (Sessions 20-22, Levels 17-19) and Act VII Finale (Sessions 23-24, Level 20)
 * for Ashes of the Whispering Tyrant: Outer Seals of Gallowspire & Vault of the Second Fire.
 */

export const ASHES_SESSION_20_ADORAK_SEAL: SessionModule = {
  id: 'ashes-s20-wailing-saint-adorak',
  schemaVersion: 2,
  sessionNumber: 20,
  title: 'The Wailing Saint of Adorak',
  subtitle: 'Act VI, Chapter 1 · Consecration Site 5 & Grand Relic Awakening (Level 17)',
  golarionRegion: 'Adorak · Outer Ash-Ring Seal-Stones',
  levelRange: { min: 17, max: 17 },
  advancementXp: 1000,
  downtimeDays: 2,
  ventureCaptain: 'Warden-Confessor Mirela Vance',
  summary:
    'Push across the ash-choked outskirts of Adorak in a 3-combat advance—breaking the Ash-Gate sentries, the monolith shrine choir, and the Dread-Fog Phasmadaemon—to claim Consecration Site 5 and unlock Grand Relics.',
  continuityNotes:
    'Claiming Consecration Site 5 (`ashes_consecration_site_5`) unlocks Level 17 Grand Relic Gifts (`ashes_relic_tier_l17`) and establishes the Grand Consecration Camp right outside Gallowspire.',
  foreshadowingSeeds: [],
  reflectionQuestions: [
    {
      id: 'refl-s20-seventh-lantern-payoff',
      question:
        'Arresting Clerk Cassian Vesper back in Caliphas prevented the Seventh Lantern from sabotaging Lady Dracov’s coalition muster—allowing Ustalav’s lancers to stand cleanly beside Nirmathas and Shudderwood outside Gallowspire. Which quiet victory from the early acts surprises you most by still echoing here?',
      requiresFlag: 'ashes_s7_vesper_arrested',
      priority: 15,
      dmNote: 'Act II -> Act VI payoff reflection for solving the Seventh Lantern conspiracy.',
    },
  ],
  startNodeId: 'ashes-s20-coalition-council',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S20_COALITION_COUNCIL.id]: S20_COALITION_COUNCIL,
    'ashes-s20-ash-fields': {
      id: 'ashes-s20-ash-fields',
      type: 'exploration',
      title: 'Ash-Ring of Fallen Adorak',
      location: 'Adorak Plains · Outer Seal-Stone Approach',
      backdropUrl: ASHES_BACKDROP_URIS.adorakSeals,
      restAvailability: 'short_only',
      narration:
        'Pale ash drifts knee-deep around towering black monoliths carved by the Shining Crusade. Spectral arms erupt through the cinders (Grasp of the Damned) ahead of the final seal-stone circle.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s20-grasp-damned',
          label: 'Consecrate the Adorak Ash-Field Hands (Grasp of the Damned hazard)',
          description: 'Lay the restless crusade dead to peace along the approach lane (Religion or Occultism DC 36).',
          skill: 'religion',
          dc: 36,
          setFlagOnSuccess: 'ashes_s20_ash_hands_calmed',
          outcomes: {
            criticalSuccess: 'Your Crusader Relics ring like golden bells—the spectral arms bow and sink back into peaceful rest.',
            success: 'You bless a clear trail through the cinders straight to the seal-stones.',
            failure: 'Icy fingers claw at your greaves briefly before you wrench clear.',
            criticalFailure: 'A chorus of lament alerts the Dread-Fog Weaver perched atop the eastern monolith!',
          },
        },
        {
          id: 'hs-s20-monolith-runes',
          label: 'Trace the Shining Crusade resonance grooves on the outer monolith',
          description: 'Prepare your Relics for the Grand Gift surge awaiting at Consecration Site 5 (Arcana or Society DC 36).',
          skill: 'arcana',
          dc: 36,
          setFlagOnSuccess: 'ashes_s20_monolith_attuned',
          outcomes: {
            criticalSuccess: 'The five ancient monolith carvings answer your four lit Consecration Sites with a crisp silver chord!',
            success: 'You confirm clearing the seal-stone circle will immediately awaken Grand Relic Gifts across the squad.',
            failure: 'Drifting ash conceals the lower geometric glyphs.',
          },
        },
      ],
      nextLabel: 'Break Through the Adorak Ash-Gate',
      nextNodeId: 'ashes-s20-gate-combat',
    },
    'ashes-s20-gate-combat': {
      id: 'ashes-s20-gate-combat',
      type: 'combat',
      title: 'Adorak Ash-Gate Sentries',
      location: 'Adorak Plains · Shattered Frontier Gate',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s20AshGateSentries),
      victoryFlag: 'ashes_s20_gate_cleared',
      victoryNarration:
        'You clear Adorak’s blackened gatehouse and push down the ash-buried avenue toward the fallen Shining Crusade shrine.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s20-nave-combat',
    },
    'ashes-s20-nave-combat': {
      id: 'ashes-s20-nave-combat',
      type: 'combat',
      title: 'Choir of the Shattered Monoliths',
      location: 'Adorak · Fallen Crusade Shrine',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s20RuinedNave),
      victoryFlag: 'ashes_s20_nave_cleared',
      victoryNarration:
        'The grim scythe-reapers vanish into ash-smoke, revealing the glowing outer seal-stone ring straight ahead.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s20-adorak-combat',
    },
    'ashes-s20-adorak-combat': {
      id: 'ashes-s20-adorak-combat',
      type: 'combat',
      title: 'The Outer Ash-Ring of Adorak',
      location: 'Adorak Seal-Stone Ring',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.adorakOuterSeal),
      victoryFlag: 'ashes_outer_ring_breached',
      victoryNarration:
        'As the Phasmadaemon collapses and the five Adorak seal-stones ignite in clean starfire, a resonant pulse ripples across all five Consecration Sites from Sallowfield to Gallowspire! Every hero’s Reforged Crusader Relic blazes into its Grand Gift tier.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s20-debrief',
    },
    'ashes-s20-debrief': {
      id: 'ashes-s20-debrief',
      type: 'debrief',
      title: 'Grand Consecration Camp Established',
      location: 'Adorak Seal-Stone Camp',
      baseSummary:
        'Ser Halden Kerr, Lady Ilona Dracov’s Palatine riders, Nirmathi rangers, and Shudderwood scouts lock down the outer perimeter while your Relics reach Grand tier. Advance to Level 18—scouts spot the Skulltaker’s gallery holding stolen Vigil hero-reliquaries.',
      xpAward: 700,
      goldAwardPerPc: 2600,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 21 — Trophy Hall of the Skulltaker (Side Ward-Breaker, Level 18).',
    },
  },
};

export const ASHES_SESSION_21_SKULLTAKER_GALLERY: SessionModule = {
  id: 'ashes-s21-trophy-hall-skulltaker',
  schemaVersion: 2,
  sessionNumber: 21,
  title: 'Trophy Hall of the Skulltaker',
  subtitle: 'Act VI, Chapter 2 (Side) · Reclaiming Stolen Hero-Reliquaries (Level 18)',
  golarionRegion: 'Outer Gallowspire · Ossuary Trophy Gallery',
  levelRange: { min: 18, max: 18 },
  advancementXp: 1000,
  downtimeDays: 1,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Execute a tight, surgical 2-combat strike into Gallowspire’s outer trophy hall—cracking the obsidian door-wardens and defeating the Skulltaker—to reclaim stolen hero-reliquaries and strip a Level 20 Warden from the finale.',
  continuityNotes:
    'Setting `ashes_stolen_reliquaries_returned` removes the Level 20 Nasurgeth Crucible Ash-Warden from Session 24’s finale via native `conditionalFlag`!',
  foreshadowingSeeds: [],
  startNodeId: 'ashes-s21-gallery-ward',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s21-gallery-ward': {
      id: 'ashes-s21-gallery-ward',
      type: 'exploration',
      title: 'Gallery of Stolen Helm-Crests',
      location: 'Outer Gallowspire · Trophy Gallery Vestibule',
      backdropUrl: ASHES_BACKDROP_URIS.adorakSeals,
      restAvailability: 'short_only',
      narration:
        'Hundreds of dented Lastwall helms line obsidian alcoves humming with a discordant funerary chorus (Banshee’s Symphony).',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s21-banshee-symphony',
          label: 'Still the Trophy Hall Requiem (Banshee’s Symphony hazard)',
          description: 'Harmonize the trapped spirit chorus with your Grand Relics (Religion or Performance DC 38).',
          skill: 'religion',
          dc: 38,
          setFlagOnSuccess: 'ashes_s21_symphony_stilled',
          outcomes: {
            criticalSuccess: 'The mourning chorus falls gratefully silent, opening a clean flank into the trophy hall.',
            success: 'You shatter the tuning-bone resonance pillar and hush the vestibule.',
            failure: 'A piercing wail rings off your armor before fading.',
            criticalFailure: 'The shriek rattles the obsidian cases, calling the Skulltaker straight down the hall!',
          },
        },
        {
          id: 'hs-s21-reliquary-ledger',
          label: 'Inspect the Skulltaker’s brass trophy inventory on the vestibule lectern',
          description: 'Identify the seven Ozem hero-reliquaries tethered to Gallowspire’s Crucible Warden (Society or Stealth DC 37).',
          skill: 'society',
          dc: 37,
          setFlagOnSuccess: 'ashes_s21_reliquary_manifest_read',
          outcomes: {
            criticalSuccess: 'You copy the exact alcove numbers and service catwalk latches—giving your squad a clean route past the door-wardens!',
            success: 'You confirm all seven stolen Vigil reliquaries sit inside the inner trophy vault.',
            failure: 'Encrypted Necril shorthand obscures the lock-room patrol cadence.',
          },
        },
      ],
      nextLabel: 'Infiltrate the Trophy Gallery Lock-Corridor',
      nextNodeId: 'ashes-s21-trophy-infiltration',
    },
    [S21_TROPHY_INFILTRATION.id]: S21_TROPHY_INFILTRATION,
    'ashes-s21-door-combat': {
      id: 'ashes-s21-door-combat',
      type: 'combat',
      title: 'Obsidian Reliquary Door-Wardens',
      location: 'Outer Gallowspire · Trophy Gallery Lock-Room',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s21GalleryDoorWardens),
      victoryFlag: 'ashes_s21_door_cleared',
      victoryNarration:
        'The lock-ward shatters and the obsidian doors swing wide into the Skulltaker’s trophy hall.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s21-skulltaker-combat',
    },
    'ashes-s21-skulltaker-combat': {
      id: 'ashes-s21-skulltaker-combat',
      type: 'combat',
      title: 'Trophy Hall of the Skulltaker',
      location: 'Outer Gallowspire · Trophy Gallery',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.skulltakerGallery),
      victoryFlag: 'ashes_stolen_reliquaries_returned',
      victoryNarration:
        'With the Skulltaker felled, you lift the final seven stolen Ozem hero-reliquaries from their obsidian cages. Deep beneath Gallowspire, an eerie groan echoes upward—one of the Pale Regent’s outer Crucible Wardens has just lost its tether forever!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s21-debrief',
    },
    'ashes-s21-debrief': {
      id: 'ashes-s21-debrief',
      type: 'debrief',
      title: 'Fallen Heroes Honored · Crucible Weakened',
      location: 'Grand Consecration Camp',
      baseSummary:
        'Warden-Confessor Mirela lays the reclaimed reliquaries beside the Adorak seal-stones, stripping the Pale Regent’s Crucible Ash-Warden from the final battle. Advance to Level 19 for the rampart assault!',
      xpAward: 650,
      goldAwardPerPc: 3600,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 22 — The Eclipse-Engine Ramparts (Act VI Finale, Level 19).',
    },
  },
};

export const ASHES_SESSION_22_ECLIPSE_RAMPARTS: SessionModule = {
  id: 'ashes-s22-eclipse-engine-ramparts',
  schemaVersion: 2,
  sessionNumber: 22,
  title: 'The Eclipse-Engine Ramparts',
  subtitle: 'Act VI Finale · Storming Gallowspire’s Threshold (Level 19)',
  golarionRegion: 'Gallowspire · Terraced Approach & Sub-Sanctum Doors',
  levelRange: { min: 19, max: 19 },
  advancementXp: 1000,
  downtimeDays: 1,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Endure a monumental 5-combat Act VI Assault Gauntlet up Gallowspire’s terraced ramparts—breaching the outer causeway, curtain-wall crossfire, conduit alcove, and ancient cinder-wyrm court without a long rest—before shattering the Eclipse-Engine.',
  continuityNotes:
    'Taking the ramparts (`ashes_ramparts_taken`) advances the party to Level 20 for Act VII’s two-part Sub-Sanctum climax.',
  foreshadowingSeeds: [],
  startNodeId: 'ashes-s22-assault-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S22_ASSAULT_BRIEFING.id]: S22_ASSAULT_BRIEFING,
    'ashes-s22-causeway-combat': {
      id: 'ashes-s22-causeway-combat',
      type: 'combat',
      title: 'Gallowspire Outer Causeway Breach',
      location: 'Gallowspire Approach · Lower Obsidian Bridge',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s22OuterCauseway),
      victoryFlag: 'ashes_s22_causeway_cleared',
      victoryNarration:
        'Your strike team clears the lower obsidian span as allied trumpets roar across the Adorak plains below.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s22-curtain-combat',
    },
    'ashes-s22-curtain-combat': {
      id: 'ashes-s22-curtain-combat',
      type: 'combat',
      title: 'Curtain-Wall Scythe-Crossfire',
      location: 'Gallowspire · First Terraced Parapet',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s22CurtainWall),
      victoryFlag: 'ashes_s22_curtain_cleared',
      victoryNarration:
        'You silence the curtain-wall crossfire—then emerald light flares overhead as the Eclipse-Engine pivots down onto the open stair! Sprint for the vaulted conduit gallery!',
      allowPostCombatRecovery: false,
      nextNodeId: 'ashes-s22-eclipse-chase',
    },
    [S22_ECLIPSE_CHASE.id]: S22_ECLIPSE_CHASE,
    'ashes-s22-alcove-combat': {
      id: 'ashes-s22-alcove-combat',
      type: 'combat',
      title: 'Soul-Conduit Alcove Keepers',
      location: 'Gallowspire · Rampart Conduit Gallery',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s22SoulConduitAlcove),
      victoryFlag: 'ashes_s22_alcove_cleared',
      victoryNarration:
        'Severed anchor-chains whip loose into the dark, opening the final stair onto the roaring upper threshold court!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s22-bastion-combat',
    },
    'ashes-s22-bastion-combat': {
      id: 'ashes-s22-bastion-combat',
      type: 'combat',
      title: 'Inner Bastion Cinder-Wyrm',
      location: 'Gallowspire · Upper Threshold Court',
      restAvailability: 'none',
      restReason: 'The Eclipse-Engine directly overhead is locking onto the allied camp—charge the terrace before it fires!',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s22InnerBastionKnights),
      victoryFlag: 'ashes_s22_bastion_cleared',
      victoryNarration:
        'The ancient cinder dragon tumbles into the abyss—not a heartbeat to spare as the Obcisidaemon and Tzitzimitl unleash the Eclipse-Engine right above you!',
      allowPostCombatRecovery: false,
      nextNodeId: 'ashes-s22-ramparts-combat',
    },
    'ashes-s22-ramparts-combat': {
      id: 'ashes-s22-ramparts-combat',
      type: 'combat',
      title: 'The Eclipse-Engine Ramparts',
      location: 'Gallowspire Terraced Threshold',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.eclipseEngineRamparts),
      victoryFlag: 'ashes_ramparts_taken',
      victoryNarration:
        'Starlight dies out of the shattered Tzitzimitl frame as the Obcisidaemon’s colossal iron blade crashes over the abyss. Before you stand the sealed obsidian doors leading down into the Sub-Sanctum.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s22-scythe-gate',
    },
    'ashes-s22-scythe-gate': {
      id: 'ashes-s22-scythe-gate',
      type: 'exploration',
      title: 'The Sub-Sanctum Scythe-Gate',
      location: 'Gallowspire · Sub-Sanctum Threshold',
      backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
      narration:
        'A razor-thin necrotic pendulum sweeps silently across the obsidian archway (Vorpal Executioner), guarding the descending spiral stair into the Ash Vault.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s22-vorpal-gate',
          label: 'Disarm the Sub-Sanctum Scythe-Gate (Vorpal Executioner hazard)',
          description: 'Shatter the necrotic counterweight runes before descending (Thievery, Arcana, or Religion DC 40).',
          skill: 'thievery',
          dc: 40,
          setFlagOnSuccess: 'ashes_s22_gate_opened',
          outcomes: {
            criticalSuccess: 'The obsidian pendulum freezes mid-arc and drops harmlessly into the pit, opening a clean descent.',
            success: 'You wedge consecrated silver pins into the rune lock, halting the blade.',
            failure: 'Sparks flare as you duck cleanly beneath the blade’s final pass.',
            criticalFailure: 'The pendulum shears stone chips off the lintel as you sprint down the stairs!',
          },
        },
        {
          id: 'hs-s22-seal-ward-survey',
          label: 'Drop a consecrated flare beacon for the coalition forces below',
          description: 'Signal Ser Halden that Gallowspire’s outer ramparts are taken and the Eclipse-Engine is dead (Religion or Survival DC 38).',
          skill: 'religion',
          dc: 38,
          setFlagOnSuccess: 'ashes_s22_rampart_flare_lit',
          outcomes: {
            criticalSuccess: 'A towering golden star-flare bursts above Gallowspire’s terrace—answering cheers roll up from Adorak miles below!',
            success: 'Your flare confirms the ramparts are secure while you descend into Act VII.',
            failure: 'High ash-winds scatter the sparks, though your Relics keep the landing sealed.',
          },
        },
      ],
      nextLabel: 'Descend Into Act VII (Level 20)',
      nextNodeId: 'ashes-s22-debrief',
    },
    'ashes-s22-debrief': {
      id: 'ashes-s22-debrief',
      type: 'debrief',
      title: 'Act VI Complete · Threshold of Level 20',
      location: 'Gallowspire Sub-Sanctum Landing',
      baseSummary:
        'Gallowspire’s outer ramparts belong to the living. Advance to full Level 20—your Reforged Crusader Relics now unlock their Capstone Consecrated Flare for the final descent into the Vault of the Second Fire!',
      xpAward: 800,
      goldAwardPerPc: 5000,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Act VII — Vault of the Second Fire (Session 23: Choir of the Ash Vault, Level 20).',
    },
  },
};

export const ASHES_SESSION_23_ASH_VAULT: SessionModule = {
  id: 'ashes-s23-choir-of-ash-vault',
  schemaVersion: 2,
  sessionNumber: 23,
  title: 'Choir of the Ash Vault',
  subtitle: 'Act VII, Chapter 1 · Twin Draconic Guardians (Level 20)',
  golarionRegion: 'Gallowspire Sub-Sanctum · Bell-Vault',
  levelRange: { min: 20, max: 20 },
  advancementXp: 1000,
  downtimeDays: 0,
  ventureCaptain: 'Warden-Confessor Mirela Vance',
  summary:
    'Descend beneath Gallowspire at full Level 20 power across a 3-combat vault plunge—breaking the threshold choir, the chained reliquary gauntlet, and the twin draconic guardians Vaelorix and Kharaz-Nul.',
  continuityNotes:
    'Defeating both draconic guardians (`ashes_vault_guardians_slain`) opens the Resonance Crucible directly ahead.',
  foreshadowingSeeds: [],
  startNodeId: 'ashes-s23-vault-approach',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S23_VAULT_APPROACH.id]: S23_VAULT_APPROACH,
    'ashes-s23-threshold-combat': {
      id: 'ashes-s23-threshold-combat',
      type: 'combat',
      title: 'Sub-Sanctum Threshold Choir',
      location: 'Gallowspire Sub-Sanctum · Vault Landing',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s23ThresholdChoir),
      victoryFlag: 'ashes_s23_threshold_cleared',
      victoryNarration:
        'You clear the vault landing and step beneath the towering obsidian ribs of the outer Bell-Ring.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s23-pillars-combat',
    },
    'ashes-s23-pillars-combat': {
      id: 'ashes-s23-pillars-combat',
      type: 'combat',
      title: 'Gauntlet of the Chained Reliquaries',
      location: 'Gallowspire Sub-Sanctum · Outer Bell-Ring',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s23ReliquaryPillars),
      victoryFlag: 'ashes_s23_pillars_cleared',
      victoryNarration:
        'Star-blighted bone splinters across the ring as twin draconic roars shake the sub-sanctum vault ahead!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s23-vault-combat',
    },
    'ashes-s23-vault-combat': {
      id: 'ashes-s23-vault-combat',
      type: 'combat',
      title: 'Choir of the Ash Vault',
      location: 'Gallowspire Sub-Sanctum · Outer Bell-Vault',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.ashVaultChoir),
      victoryFlag: 'ashes_vault_guardians_slain',
      victoryNarration:
        'Vaelorix’s funeral bell-scales go silent and Kharaz-Nul’s green cinders drift dead into the pit. Beyond the vaulted archway blazes the emerald crystal of the Second Radiant Fire—and waiting calmly beside it stands the Pale Regent.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s23-eve-downtime',
    },
    [S23_EVE_DOWNTIME.id]: S23_EVE_DOWNTIME,
    'ashes-s23-debrief': {
      id: 'ashes-s23-debrief',
      type: 'debrief',
      title: 'Before the Resonance Crucible',
      location: 'Sub-Sanctum Inner Threshold',
      baseSummary:
        'Tend wounds, refocus every spell and focus point, and ready your Level 20 Consecrated Flare. One final chamber remains between the Inner Sea and the Second Radiant Fire.',
      xpAward: 700,
      goldAwardPerPc: 0,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 24 — Snuffing the Second Fire (Campaign Finale, Level 20).',
    },
  },
};

export const ASHES_SESSION_24_SECOND_FIRE_FINALE: SessionModule = {
  id: 'ashes-s24-snuffing-the-second-fire',
  schemaVersion: 2,
  sessionNumber: 24,
  title: 'Snuffing the Second Fire',
  subtitle: 'Act VII Finale · The Pale Regent & Resonance Crucible (Level 20)',
  golarionRegion: 'Gallowspire Sub-Sanctum · Resonance Crucible',
  levelRange: { min: 20, max: 20 },
  advancementXp: 1000,
  downtimeDays: 0,
  ventureCaptain: 'Ser Halden Kerr & Warden-Confessor Mirela',
  summary:
    'Push through a 4-combat Level 20 Final Crucible Ascent—breaking the lower spiral honor guard, the abyssal conduit bridge, and the Pale Choir antechamber—before confronting the Pale Regent over the chained emerald crystal to snuff the Second Radiant Fire.',
  continuityNotes:
    'Completing the finale sets `ashes_second_fire_quenched` and `ashes_campaign_complete`. Reclaiming Vigil’s reliquaries in Session 21 removes the Nasurgeth Crucible Warden from the battle; solving the Fivefold Seal-Chord Master Puzzle unlocks the Harmonic Breach alternate route past the Pale Choir and the Secret Fivefold Inversion Ending.',
  foreshadowingSeeds: [],
  reflectionQuestions: [
    {
      id: 'refl-s24-fivefold-inversion',
      question:
        'By weaving all five Shining Crusade tones gathered from Sallowfield to Encarthan into the Fivefold Inversion, you did not merely stop a catastrophe—you poured life back into Adorak’s dead ash. What does it mean to turn a weapon of extinction into a dawn?',
      requiresFlag: 'ashes_s24_gravelands_inversion_ending',
      priority: 22,
      dmNote: 'Secret Fivefold Inversion Ending capstone reflection.',
    },
    {
      id: 'refl-s24-grand-epilogue',
      question:
        'From a battered chapel-keep with dwindling salt casks to the obsidian heart of Gallowspire, your squad refused to let the dark claim the frontier unchallenged. As dawn breaks clear over Lantern Watch and the Gravelands, what legacy do your heroes leave behind?',
      requiresFlag: 'ashes_campaign_complete',
      priority: 20,
      dmNote: 'Campaign capstone epilogue reflection across Levels 1-20.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 'ashes-s24-bridge-combat',
      defaultTargetId: 'ashes-s24-antechamber-combat',
      targetNodeId: 'ashes-s24-harmonic-breach',
      requiresFlag: 'ashes_s24_fivefold_chord_solved',
      label: 'Channel the Fivefold Seal-Chord Across the Chasm to Shatter the Pale Choir’s Barrier (120 XP)',
      xpReward: 120,
    },
  ],
  startNodeId: 'ashes-s24-crucible-threshold',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S24_CRUCIBLE_THRESHOLD.id]: S24_CRUCIBLE_THRESHOLD,
    'ashes-s24-spiral-combat': {
      id: 'ashes-s24-spiral-combat',
      type: 'combat',
      title: 'Lower Spiral Death-Guard',
      location: 'Gallowspire Sub-Sanctum · Final Approach Spiral',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s24LowerSpiral),
      victoryFlag: 'ashes_s24_spiral_cleared',
      victoryNarration:
        'The Pale Regent’s honor guard falls silent, revealing the glowing obsidian bridge spanning the abyss toward the Resonance Crucible.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s24-bridge-combat',
    },
    'ashes-s24-bridge-combat': {
      id: 'ashes-s24-bridge-combat',
      type: 'combat',
      title: 'Bridge of the Second Fire',
      location: 'Gallowspire Sub-Sanctum · Abyssal Conduit Span',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s24ReliquaryBridge),
      victoryFlag: 'ashes_s24_bridge_cleared',
      victoryNarration:
        'The colossal obcisidaemons pitch into the abyss, leaving only the blinding emerald antechamber ahead.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s24-antechamber-combat',
    },
    [S24_HARMONIC_BREACH.id]: S24_HARMONIC_BREACH,
    'ashes-s24-antechamber-combat': {
      id: 'ashes-s24-antechamber-combat',
      type: 'combat',
      title: 'Antechamber of the Pale Choir',
      location: 'Gallowspire Sub-Sanctum · Outer Resonance Ring',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s24CrucibleAntechamber),
      victoryFlag: 'ashes_s24_antechamber_cleared',
      victoryNarration:
        'The Kimenhul’s ignition chant breaks in half. Ahead across the circular obsidian dais, the Pale Regent lowers his bone-white scythe and awaits you.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s24-regent-parley',
    },
    'ashes-s24-regent-parley': {
      id: 'ashes-s24-regent-parley',
      type: 'conversation',
      title: 'Executor of the Second Fire',
      location: 'Gallowspire Sub-Sanctum · Resonance Crucible',
      backdropUrl: ASHES_BACKDROP_URIS.gallowspireCrucible,
      npcId: 'ashes-npc-pale-regent',
      restAvailability: 'short_only',
      introNarration:
        'Four obsidian chains suspend a blinding emerald crystal above a bottomless pit while six green braziers hiss around the circular vault. The Pale Regent turns with unnerving funeral courtesy, holding a cracked Lastwall reliquary lantern in one hand and a bone-white scythe in the other.',
      startTurnId: 'turn-regent-final',
      returnNodeId: 'ashes-s24-finale-combat',
      nextNodeId: 'ashes-s24-finale-combat',
      turns: {
        'turn-regent-final': {
          id: 'turn-regent-final',
          speakerName: 'The Pale Regent',
          speakerRole: 'Whispering Way Arch-Executor (Grim Reaper)',
          text: '"Good evening, Border Wardens of Lantern Watch. You carried those little silver keepsakes a very long way—from Sallowfield’s damp stones across Encarthan’s waves. Yet every candle gutters out in the end. Step onto the ring and let the Second Fire finish what Vigil began."',
          options: [
            {
              id: 'opt-s24-invert-second-fire',
              label: 'Sound the completed Fivefold Seal-Chord (Silver, Iron, Ash, Dawn, Star) to INVERT the Second Radiant Fire and pour its stolen vitality back into the dead soil of Lastwall!',
              tone: 'Legendary',
              requiresFlag: 'ashes_s24_fivefold_chord_solved',
              setsFlag: 'ashes_s24_gravelands_inversion_ending',
              concludesConversation: true,
              choice: {
                id: 'ashes_s24_final_stance',
                value: 'fivefold_inversion',
                scope: 'party',
                summary: 'Mastery of the campaign-long Fivefold Seal-Chord let the squad invert the Second Radiant Fire into a wave of living rebirth across the Gravelands.',
                traits: ['legendary', 'radiant'],
                dmHook: 'Unlocks the Secret Third Epilogue Vignette (Green Adorak) in S24_EPILOGUE_DAWN.',
              },
              outcomes: {
                success:
                  'For the first and only time, the Pale Regent’s funeral poise shatters! Five golden chords slam into the chained crystal simultaneously, reversing its violet glare into blinding sunrise warmth as the Regent leaps forward in fury!',
              },
            },
            {
              id: 'opt-s24-ignite-relics',
              label: 'Raise your awakened Crusader Relics together and invoke every reclaimed Consecration Site!',
              tone: 'Radiant',
              setsFlag: 'ashes_s24_relics_flared',
              concludesConversation: true,
              choice: {
                id: 'ashes_s24_final_stance',
                value: 'consecrated_flare',
                scope: 'party',
                summary: 'The squad met the Pale Regent by raising all five reclaimed Consecration Sites in unison.',
                traits: ['radiant', 'united'],
              },
              outcomes: {
                success: 'Blinding amber-and-silver light answers from Sallowfield, Carrion Hill, Ozem’s Bridge, Encarthan’s Beacon, and Adorak—cracking the emerald glare as the final battle erupts!',
              },
            },
            {
              id: 'opt-s24-challenge-tyrant',
              label: '"Every dead empire rots to dust, Regent—step off that ring and let Lantern Watch snuff your fire!"',
              tone: 'Defiant',
              setsFlag: 'ashes_s24_regent_challenged',
              concludesConversation: true,
              choice: {
                id: 'ashes_s24_final_stance',
                value: 'border_defiance',
                scope: 'party',
                summary: 'The squad defied the Pale Regent in the name of Lantern Watch and the living frontier.',
                traits: ['defiant', 'fearless'],
              },
              outcomes: {
                success: 'The Pale Regent inclines his skull-pale brow with chilling poise and raises his bone-white scythe—the Resonance Crucible rings like thunder as the final duel begins!',
              },
            },
          ],
        },
      },
    },
    'ashes-s24-finale-combat': {
      id: 'ashes-s24-finale-combat',
      type: 'combat',
      title: 'Snuffing the Second Fire',
      location: 'Gallowspire Sub-Sanctum · Resonance Crucible',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.paleRegentCrucible),
      victoryFlag: 'ashes_campaign_complete',
      victoryNarration:
        'The bone-white scythe shatters across the inner ring as your Reforged Crusader Relics pour consecrated fire straight into the chained crystal. With one clear bell-tone heard miles above on the ash plains, the emerald glare dies forever—leaving only cool silver dust settling over Gallowspire’s quiet stones.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s24-epilogue-dawn',
    },
    [S24_EPILOGUE_DAWN.id]: S24_EPILOGUE_DAWN,
    'ashes-s24-debrief': {
      id: 'ashes-s24-debrief',
      type: 'debrief',
      title: 'Campaign Complete · Dawn Over Lantern Watch',
      location: 'Lantern Watch & the Reclaimed Border',
      baseSummary:
        'The Second Radiant Fire is quenched forever. Across Ustalav, Nirmathas, and the border of the Gravelands, parish bells answer the beacon of Lantern Watch—no longer a desperate refugee outpost, but the living heart of a frontier that refused despair. Thank you for playing Ashes of the Whispering Tyrant (Levels 1–20)!',
      xpAward: 1000,
      goldAwardPerPc: 0,
      reputationAward: 5,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Campaign Chronicle Complete — Ashes of the Whispering Tyrant (Levels 1–20).',
    },
  },
};

export const ASHES_ACTS6TO7_SESSIONS: readonly SessionModule[] = [
  ASHES_SESSION_20_ADORAK_SEAL,
  ASHES_SESSION_21_SKULLTAKER_GALLERY,
  ASHES_SESSION_22_ECLIPSE_RAMPARTS,
  ASHES_SESSION_23_ASH_VAULT,
  ASHES_SESSION_24_SECOND_FIRE_FINALE,
];
