import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import {
  CHAINS_DIS_VOIDING_SEAL_PUZZLE,
  CHAINS_RED_WAX_CIPHER_PUZZLE,
  CHAINS_VELVET_GRID_PUZZLE,
} from './crossActMysteries';
import { CHAINS_ACT1_ENCOUNTER_MAP, CHAINS_MAPS } from './encountersAct1';

/**
 * Playable Session 0 + Act I (Sessions 1–4 · Levels 1–4) for Chains of the Ashen Crown.
 */

export const CHAINS_SESSION_0: SessionModule = {
  id: 'chains-s00-sunken-proscenium',
  schemaVersion: 2,
  sessionNumber: 0,
  title: 'Curfew at the Sunken Proscenium',
  subtitle: 'Session 0 · Rebel Cell Orientation, Oath-Relics & Listening Drone (Level 1)',
  golarionRegion: 'Westcrown · Abandoned Opera-Crypt Safehouse',
  levelRange: { min: 1, max: 1 },
  advancementXp: 1000,
  downtimeDays: 2,
  ventureCaptain: 'Lady Seraphina Voss',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Recruited beneath a flooded Westcrown opera stage, claim cracked Thrune inquisitor seals as dormant Unbound Oath-Relics, verify the canal trapdoors, and silence a brass listening drone before it alerts the Dottari.',
  startNodeId: 'chains-s0-orientation',
  nodes: {
    'chains-s0-orientation': {
      id: 'chains-s0-orientation',
      type: 'conversation',
      title: 'Briefing Beneath the Stage',
      location: 'Westcrown · Sunken Proscenium Opera-Crypt',
      backdropUrl: CHAINS_MAPS.operaRafters.url,
      npcId: 'chains-npc-lady-seraphina-voss',
      introNarration:
        'Lantern-light trembles on flooded orchestra pits as rain drums against Westcrown’s shuttered curfew roofs. **Lady Seraphina Voss** slides four cracked brass Thrune inquisitor seals across a prop trunk.',
      startTurnId: 'turn-chains-s0-welcome',
      returnNodeId: 'chains-s0-safehouse-sweep',
      nextNodeId: 'chains-s0-safehouse-sweep',
      turns: {
        'turn-chains-s0-welcome': {
          id: 'turn-chains-s0-welcome',
          speakerName: 'Lady Seraphina Voss',
          speakerRole: 'Unbound Rose Cell Coordinator',
          text: '"Welcome to the Sunken Proscenium. Ahead lie Thrune curfews, debt-bondage soul contracts, and diabolic legalism. Break the brass chains on these seized seals—whether you Purify them into Milani’s dawn or Subvert Hell’s own spark, they answer to you now."',
          options: [
            {
              id: 'opt-chains-s0-claim',
              label: 'Snap the Thrune seal chains and check the opera-crypt trapdoors.',
              tone: 'Respectful',
              setsFlag: 'chains_s0_relics_claimed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Each broken seal hums warmly in your palm as Daria Ironquill passes out freshly inked curfew passes.',
              },
            },
          ],
        },
      },
    },
    'chains-s0-safehouse-sweep': {
      id: 'chains-s0-safehouse-sweep',
      type: 'exploration',
      title: 'Inspecting the Canal Hatch & Forged Passes',
      location: 'Sunken Proscenium · Backstage Catwalks',
      backdropUrl: CHAINS_MAPS.operaRafters.url,
      narration:
        'Before opening operations, sweep the backstage rafters and verify Daria Ironquill’s forged merchant curfew passes—just as a burnished **Thrune Brass-Eye Listening Drone** clicks awake overhead!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-chains-s0-hatch',
          label: 'Inspect the canal trapdoor sightlines and forged curfew stamps',
          description: 'Confirm the opera-crypt sits cleanly outside Dottari sightlines (Stealth or Society DC 13).',
          skill: 'stealth',
          dc: 13,
          setFlagOnSuccess: 'chains_s0_hatch_checked',
          outcomes: {
            criticalSuccess:
              'Clean canal blind-spot and flawless wax impressions—your cell starts cleanly at Heat 1 (Ghost Cell)!',
            success:
              'The canal hatch holds dry and quiet, keeping your cover papers Fresh.',
            failure:
              'A loose iron grate clinks softly, though the canal rain swallows the noise.',
          },
        },
      ],
      nextNodeId: 'chains-s0-drone-combat',
      nextLabel: 'Silence the Brass-Eye Listening Drone',
    },
    'chains-s0-drone-combat': {
      id: 'chains-s0-drone-combat',
      type: 'combat',
      title: 'Static in the Rafters',
      location: 'Sunken Proscenium · Backstage Rafters',
      encounter: compileEncounterSpec(CHAINS_ACT1_ENCOUNTER_MAP.listeningDrone),
      victoryFlag: 'chains_s0_drone_silenced',
      nextNodeId: 'chains-s0-debrief',
    },
    'chains-s0-debrief': {
      id: 'chains-s0-debrief',
      type: 'debrief',
      title: 'Sunken Proscenium Cell Operational (Level 2)',
      location: 'Westcrown · Sunken Proscenium Opera-Crypt',
      xpAward: 1000,
      goldAwardPerPc: 15,
      reputationAward: 2,
      factionAffected: "Envoy's Alliance",
      setsFlag: 'chains_s0_complete',
      baseSummary:
        'The Thrune Brass-Eye Listening Drone lies silenced and four **Unbound Oath-Relics** awaken at Minor Tier (Purify or Subvert lean). Advance to **Level 2** and launch the Pier Four customs raid!',
      chronicleSummary:
        'Secured the Sunken Proscenium safehouse, broke four Thrune brass seals into Oath-Relics, and dismantled an inquisitor listening drone.',
      nextArcTeaser:
        'Next in Session 1 (The Night-Watch Customs Barge): liberate three debt-prisoners and steal Magistrate Vex’s red-wax tax ledger.',
    },
  },
};

export const CHAINS_SESSION_1: SessionModule = {
  id: 'chains-s01-customs-barge',
  schemaVersion: 2,
  sessionNumber: 1,
  title: 'The Night-Watch Customs Barge',
  subtitle: 'Act I, Chapter 1 · Fog Raid on Customs Pier Four (Level 2)',
  golarionRegion: 'Westcrown Canal Quarter · Customs Pier Four',
  levelRange: { min: 2, max: 2 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Lady Seraphina Voss',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Raid a fog-wrapped Dottari customs barge to free three political debt-prisoners, seize Magistrate Vex’s red-wax tax ledger, and crack its three-step Chancellery margin cipher.',
  startNodeId: 'chains-s1-pier-explore',
  nodes: {
    'chains-s1-pier-explore': {
      id: 'chains-s1-pier-explore',
      type: 'exploration',
      title: 'Fog Over Customs Pier Four',
      location: 'Westcrown Canal · Customs Pier Four',
      backdropUrl: CHAINS_MAPS.customsBarge.url,
      narration:
        'Canal mist curls across cobblestones beside a moored Dottari customs barge. A brass pier-bell hangs by the gangplank—and inside the locked captain’s strongbox sits a red-wax customs ledger stamped with a three-step Thrune margin cipher!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-chains-s1-muffle-bell',
          label: 'Muffle the brass pier-bell clapper before boarding',
          description: 'Jam the alarm bell with soaked hemp rope so Dottari guards cannot spike Heat (Thievery DC 16).',
          skill: 'thievery',
          dc: 16,
          setFlagOnSuccess: 'chains_prisoners_freed',
          outcomes: {
            criticalSuccess:
              'The brass bell swings mute—keeping Safehouse Heat frozen while you slip aboard cleanly!',
            success:
              'You bind the bell clapper tightly enough to buy precious silence.',
            failure:
              'A patrolling guard spots movement near the quay bollards—weapons out!',
          },
        },
      ],
      optionalPuzzle: CHAINS_RED_WAX_CIPHER_PUZZLE,
      nextNodeId: 'chains-s1-combat',
      nextLabel: 'Board the Customs Barge',
    },
    'chains-s1-combat': {
      id: 'chains-s1-combat',
      type: 'combat',
      title: 'Fog Over Customs Pier Four',
      location: 'Westcrown · Moored Customs Barge',
      encounter: compileEncounterSpec(CHAINS_ACT1_ENCOUNTER_MAP.customsBarge),
      victoryFlag: 'chains_red_wax_ledger_taken',
      nextNodeId: 'chains-s1-debrief',
    },
    'chains-s1-debrief': {
      id: 'chains-s1-debrief',
      type: 'debrief',
      title: 'Prisoners Liberated & Red-Wax Ledger Stolen',
      location: 'Sunken Proscenium Safehouse',
      xpAward: 1000,
      goldAwardPerPc: 30,
      reputationAward: 2,
      factionAffected: "Envoy's Alliance",
      setsFlag: 'chains_red_wax_ledger_taken',
      baseSummary:
        'Three Westcrown guildfolk escape Thrune debt-bondage and disbarred notary **Corvin "Fine-Print" Talos** traces the stolen ledger straight to a midnight Nidal courier exchange in Velvet Alley.',
      chronicleSummary:
        'Raided Customs Pier Four under fog, freed three shackled prisoners, and seized Magistrate Vex’s red-wax tax ledger.',
      nextArcTeaser:
        'Next in Session 2 (The Nidal Letter-Drop): intercept a Fetchling spotter and Imp messenger carrying Loophole I.',
    },
  },
};

export const CHAINS_SESSION_2: SessionModule = {
  id: 'chains-s02-nidal-letter-drop',
  schemaVersion: 2,
  sessionNumber: 2,
  title: 'The Nidal Letter-Drop',
  subtitle: 'Act I, Chapter 2 · Shadow Alley Interception & Loophole I (Level 2)',
  golarionRegion: 'Westcrown · Velvet Alley',
  levelRange: { min: 2, max: 2 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Lady Seraphina Voss',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Ambush a Nidal Velvet-Blade Spotter and Contract-Quill Imp exchanging blackmail dossiers in Velvet Alley, triangulate their hidden Westcrown relay vault, and secure Loophole I.',
  startNodeId: 'chains-s2-alley-explore',
  nodes: {
    'chains-s2-alley-explore': {
      id: 'chains-s2-alley-explore',
      type: 'exploration',
      title: 'Rain-Slicked Sightlines in Velvet Alley',
      location: 'Westcrown · Velvet Alley & Iron Fire-Escapes',
      backdropUrl: CHAINS_MAPS.velvetAlley.url,
      narration:
        'Rain patters down soot-streaked iron fire-escapes as a shadow-cloaked courier waits beneath a dead streetlamp. Chalked beside the alley drainpipe are three Westcrown watch-tower triangulation bearings!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-chains-s2-spot-imp',
          label: 'Scan the rain-slicked eaves for an invisible Contract-Quill Imp',
          description: 'Spot distorted raindrop ripples around the hovering fiend before combat starts (Perception/Society DC 17).',
          skill: 'society',
          dc: 17,
          setFlagOnSuccess: 'chains_judge_protected',
          outcomes: {
            criticalSuccess:
              'You pinpoint the invisible Imp clutching the sealed blackmail packet—and copy the watch-tower chalk marks cleanly!',
            success:
              'You mark the courier’s dead-drop satchel and protect the sympathetic judge’s name.',
            failure:
              'Darkness shrouds the balcony until steel flashes from the shadows!',
          },
        },
      ],
      optionalPuzzle: CHAINS_VELVET_GRID_PUZZLE,
      nextNodeId: 'chains-s2-combat',
      nextLabel: 'Intercept the Velvet Alley Exchange',
    },
    'chains-s2-combat': {
      id: 'chains-s2-combat',
      type: 'combat',
      title: 'Exchange in Velvet Alley',
      location: 'Westcrown · Velvet Alley',
      encounter: compileEncounterSpec(CHAINS_ACT1_ENCOUNTER_MAP.shadowLetterDrop),
      victoryFlag: 'chains_loophole_1_found',
      nextNodeId: 'chains-s2-debrief',
    },
    'chains-s2-debrief': {
      id: 'chains-s2-debrief',
      type: 'debrief',
      title: 'Loophole I Notarized · Sympathetic Judge Protected',
      location: 'Sunken Proscenium Safehouse',
      xpAward: 1000,
      goldAwardPerPc: 40,
      reputationAward: 2,
      factionAffected: "Envoy's Alliance",
      setsFlag: 'chains_loophole_1_found',
      baseSummary:
        'Corvin Talos notarizes Magistrate Cassian Vex’s forged probate witness signatures as **Loophole I**—ready to break Vex’s infernal contract buff and turn his hired Enforcer in Session 4!',
      chronicleSummary:
        'Intercepted the Nidal Velvet-Blade courier and Contract-Quill Imp in Velvet Alley, protecting a sympathetic magistrate and securing Infernal Loophole I.',
      nextArcTeaser:
        'Next in Session 3 (Kennels of the Cinder-Chain): break a Dottari Hell Hound sweep closing in on the opera-crypt.',
    },
  },
};

export const CHAINS_SESSION_3: SessionModule = {
  id: 'chains-s03-cinder-chain-kennels',
  schemaVersion: 2,
  sessionNumber: 3,
  title: 'Kennels of the Cinder-Chain',
  subtitle: 'Act I, Chapter 3 · Breaking the Canal Curfew Sweep (Level 3)',
  golarionRegion: 'Westcrown · Stepped Canal Intersection',
  levelRange: { min: 3, max: 3 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Lady Seraphina Voss',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Divert and defeat a Dottari Precinct Sergeant and glowing Cinder-Chain Kennel Hound prowling the stepped canal arches before they sniff out the Sunken Proscenium.',
  startNodeId: 'chains-s3-canal-explore',
  nodes: {
    'chains-s3-canal-explore': {
      id: 'chains-s3-canal-explore',
      type: 'exploration',
      title: 'False Scent Along the Canal Steps',
      location: 'Westcrown · Stepped Canal Intersection',
      backdropUrl: CHAINS_MAPS.canalSteps.url,
      narration:
        'Orange embers spill down the wet stone steps as a **Cinder-Chain Kennel Hound** strains against its brass leash. **Daria Ironquill** hands you pungent printer’s turpentine to mask the opera-crypt’s trail.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-chains-s3-lay-decoy',
          label: 'Mask the safehouse stairwell with printer’s ink and sulfur',
          description: 'Throw the tracking hound off the Sunken Proscenium’s scent before ambushing the patrol (Survival or Stealth DC 18).',
          skill: 'stealth',
          dc: 18,
          setFlagOnSuccess: 'chains_safehouse_hidden',
          outcomes: {
            criticalSuccess:
              'The hound sneezes wildly and veers onto the open steps—leaving the patrol exposed beneath the gas-lamps!',
            success:
              'The opera-crypt trail stays masked as the kennel squad marches into range.',
            failure:
              'The Kennel Hound bays in fury, alerting the Precinct Sergeant immediately!',
          },
        },
      ],
      nextNodeId: 'chains-s3-combat',
      nextLabel: 'Break the Kennel Sweep',
    },
    'chains-s3-combat': {
      id: 'chains-s3-combat',
      type: 'combat',
      title: 'Hounds on the Canal Steps',
      location: 'Westcrown · Stepped Canal Intersection',
      encounter: compileEncounterSpec(CHAINS_ACT1_ENCOUNTER_MAP.kennelSweep),
      victoryFlag: 'chains_safehouse_hidden',
      nextNodeId: 'chains-s3-debrief',
    },
    'chains-s3-debrief': {
      id: 'chains-s3-debrief',
      type: 'debrief',
      title: 'Opera-Crypt Hidden · Vault Keys Seized (Level 4)',
      location: 'Sunken Proscenium Safehouse',
      xpAward: 1000,
      goldAwardPerPc: 65,
      reputationAward: 2,
      factionAffected: 'Radiant Oath',
      setsFlag: 'chains_safehouse_hidden',
      baseSummary:
        'The Cinder-Chain sweep collapses without ever sighting the Sunken Proscenium, and captured curfew schedules reveal **Magistrate Cassian Vex’s** midnight foreclosure session inside Westcrown’s Probate Archive Vault. Advance to **Level 4**!',
      chronicleSummary:
        'Ambushed the Dottari kennel patrol on the canal steps, keeping the opera-crypt concealed and seizing keys to the Probate Vault.',
      nextArcTeaser:
        'Next in Session 4 (Cross-Examination of Magistrate Vex): crash the Probate Vault climax and uncover the Ashen Crown Charter.',
    },
  },
};

export const CHAINS_SESSION_4: SessionModule = {
  id: 'chains-s04-probate-vault-climax',
  schemaVersion: 2,
  sessionNumber: 4,
  title: 'Cross-Examination of Magistrate Vex',
  subtitle: 'Act I Finale · Showdown in the Probate Archive Vault (Level 4)',
  golarionRegion: 'Westcrown · Domed Probate Archive Vault',
  levelRange: { min: 4, max: 4 },
  advancementXp: 1000,
  downtimeDays: 5,
  ventureCaptain: 'Lady Seraphina Voss',
  continuityNotes: '',
  foreshadowingSeeds: [],
  authoredBy: 'builtin',
  createdAt: '2026-12-28',
  summary:
    'Storm the domed Westcrown Probate Archive Vault, invoke Loophole I to break Hellbound Attorney Cassian Vex’s opening buff and turn his Enforcer, and uncover the Ashen Crown Charter binding Westcrown to Dis.',
  startNodeId: 'chains-s4-vault-explore',
  nodes: {
    'chains-s4-vault-explore': {
      id: 'chains-s4-vault-explore',
      type: 'exploration',
      title: 'Iron Ledger Stacks & the Master Charter Rubric',
      location: 'Westcrown · Domed Probate Archive Vault',
      backdropUrl: CHAINS_MAPS.probateVault.url,
      narration:
        'Red-wax braziers smoke beneath towering iron ledger shelves as **Magistrate Cassian Vex** reads a midnight foreclosure writ from the brass notary dais. Carved onto the outer archive lectern is the four-clause rubric of the **Ashen Crown Charter**!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-chains-s4-invoke-loophole',
          label: 'Slam Loophole I onto the probate lectern before initiative',
          description: 'Cite Vex’s forged probate witnesses aloud to rattle the barrister and turn his hired Enforcer (Society DC 19).',
          skill: 'society',
          dc: 19,
          setFlagOnSuccess: 'chains_loophole_1_found',
          outcomes: {
            criticalSuccess:
              'Vex’s floating contracts burst into ash! His hired Enforcer drops his iron knuckles and bolts for the exit while Vex starts Frightened 1 & Off-Guard!',
            success:
              'The forged witness seals hold up under courtroom law—rattling Vex before steel is drawn.',
            failure:
              'Vex sneers and slams his gavel—calling his Zebub eavesdropper and Hell Hound forward!',
          },
        },
      ],
      optionalPuzzle: CHAINS_DIS_VOIDING_SEAL_PUZZLE,
      nextNodeId: 'chains-s4-combat',
      nextLabel: 'Confront Magistrate Cassian Vex',
    },
    'chains-s4-combat': {
      id: 'chains-s4-combat',
      type: 'combat',
      title: 'Cross-Examination in the Probate Vault',
      location: 'Westcrown · Probate Archive Vault',
      encounter: compileEncounterSpec(CHAINS_ACT1_ENCOUNTER_MAP.probateVaultClimax),
      victoryFlag: 'chains_vex_defeated',
      nextNodeId: 'chains-s4-debrief',
    },
    'chains-s4-debrief': {
      id: 'chains-s4-debrief',
      type: 'debrief',
      title: 'Act I Complete · The Ashen Crown Charter Revealed (Level 5)',
      location: 'Westcrown · Sunken Proscenium War-Room',
      xpAward: 1000,
      goldAwardPerPc: 120,
      reputationAward: 3,
      factionAffected: "Envoy's Alliance",
      setsFlag: 'chains_ashen_charter_revealed',
      baseSummary:
        'Magistrate Cassian Vex is defeated and the stolen vault transcript reveals the true conspiracy: **House Thrune pledged the entire province’s ley-lines to the Contract Chancellery of Dis** under the Ashen Crown Charter! Advance to **Level 5** and awaken Oath-Relic Minor Gift 2 for Act II’s Masquerade of the Crimson Lease!',
      chronicleSummary:
        'Defeated Hellbound Attorney Cassian Vex inside Westcrown’s Probate Vault and uncovered the Ashen Crown Charter binding Cheliax to Dis.',
      nextArcTeaser:
        'Next in Act II (Masks of Velvet & Ash · Levels 5–7): infiltrate the Masquerade of the Crimson Lease under forged cover identities.',
    },
  },
};

export const CHAINS_ACT1_SESSIONS: readonly SessionModule[] = [
  CHAINS_SESSION_0,
  CHAINS_SESSION_1,
  CHAINS_SESSION_2,
  CHAINS_SESSION_3,
  CHAINS_SESSION_4,
];
