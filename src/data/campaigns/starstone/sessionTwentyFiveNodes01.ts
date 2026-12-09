import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S25_SHATTERED_STAIRWELL_ENCOUNTER,
  S25_REALITY_ANCHOR_ENCOUNTER,
  S25_MIRROR_VAULT_ENCOUNTER,
} from './sessionTwentyFiveEncounters';

/**
 * Act VII · Session 25 Nodes (Part 1: Chasm Descent through Fight 3)
 * Descent into the Starstone Echo (Main · Level 20 Capstone · Part 1)
 */

const starstoneChasmMap = FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap;

export const nodes: Record<string, SessionNode> = {
  // 1. OPENING BRIEFING: THE DECEMVIRATE & ALLIED INNER SEA VANGUARD
  'node-s25-chasm-vanguard-briefing': {
    id: 'node-s25-chasm-vanguard-briefing',
    type: 'conversation',
    title: 'Into the Starstone Chasm: The Grand Alliance Vanguard',
    location: 'Absalom · Starstone Chasm · First-Age Descent Arch',
    backdropUrl: starstoneChasmMap,
    npcId: 'npc-decemvirate-envoy',
    introNarration:
      'Golden brilliance pours upward from the fathomless **Starstone Chasm** as your **Level 20 squad** steps onto the impossible, gravity-defying stairs beneath the Starstone Cathedral! Behind you, every ally earned across twenty-four sessions—**Ambrus Valsin**, the **Three Deans**, **Tessa Vane**, **Dalen Korr**, **Calisro Benarry**, and the **Masked Envoy of the Decemvirate**—forms an unbroken shield-wall holding Absalom’s rim!',
    startTurnId: 'turn-s25-open',
    returnNodeId: 'node-s25-shattered-stairwell-fight',
    nextNodeId: 'node-s25-shattered-stairwell-fight',
    restAvailability: 'full',
    restReason: 'Your squad descends at the pinnacle of Level 20 power with full Daily Preparations and 10th-rank slots ready!',
    turns: {
      'turn-s25-open': {
        id: 'turn-s25-open',
        speakerName: 'Masked Envoy of the Decemvirate',
        speakerRole: 'Voice of the Ten · Pathfinder Society',
        text:
          '“Everything we have fought for since your Confirmation comes down to these two descents. Below lies the Sub-Cathedral—warped by three Azlanti Reality Anchors and guarded by the Cabal’s Ascended Champions. Smash through to the golden Sanctuary doors of the **First Age Harmonic Nexus** so you can face the Mastermind and the Awakened Echo at full strength!”',
        isTopicHub: true,
        hubPrompt: 'Invoke your Session 22 Resonance Key and Act VI mandate before descending:',
        options: [
          {
            id: 'opt-s25-boon-swords-breach',
            label: '[Aspect of the Swords] Drive the Blade of Four Energies (Greater) into the First Reality Anchor’s fault-seam to bypass Fight 2',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_swords_vanguard',
            stayOnTurn: true,
            setsFlag: 's25_chasm_anchor_bypassed',
            outcomes: {
              success:
                'All four elemental energies surge down the shifting blade and cleave straight through the Chasm’s gravity-ward before the six-foe Anchor Guard can mobilize—unlocking a direct vanguard skip past Fight 2 straight into the Mirror Vault!',
            },
          },
          {
            id: 'opt-s25-boon-scrolls-decipher',
            label: '[Aspect of the Scrolls] Reflect First-Age Architect credentials off your Reflecting Shield to bypass Fight 2',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_scrolls_foresight',
            stayOnTurn: true,
            setsFlag: 's25_chasm_anchor_bypassed',
            outcomes: {
              success:
                'Your mirror-silver Reflecting Shield bounces your Scrolls Resonance Key across the gravity-glass, revealing a hidden Azlanti maintenance stairwell—unlocking a clean bloodless skip past the six-foe First Reality Anchor wave (Fight 2)!',
            },
          },
          {
            id: 'opt-s25-boon-spells-stabilize',
            label: '[Aspect of the Spells] Anchor a Dispelling Globe from your Staff of Providence across the Chasm rift to bypass Fight 2',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_spells_aegis',
            stayOnTurn: true,
            setsFlag: 's25_chasm_anchor_bypassed',
            outcomes: {
              success:
                'Your Staff of Providence neutralizes the Chasm’s spatial shear in a single golden arc—phasing your squad cleanly past the six-foe Anchor Guard (Fight 2) and priming you Blessed for the Mirror Vault (Fight 3)!',
            },
          },
          {
            id: 'opt-s25-descend-chasm',
            label: 'Step onto the gravity-warped marble stairs and begin the Descent into the Starstone Echo!',
            concludesConversation: true,
            outcomes: {
              success:
                'As the Three Deans raise their banners behind you, gravity shifts sideways and your boots strike the luminous stairs of the Sub-Cathedral!',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: THE SHATTERED STAIRWELL
  'node-s25-shattered-stairwell-fight': {
    id: 'node-s25-shattered-stairwell-fight',
    type: 'combat',
    title: 'Fight 1: The Shattered Stairwell',
    location: 'Absalom · Starstone Chasm Upper Descent',
    encounter: S25_SHATTERED_STAIRWELL_ENCOUNTER,
    allowPostCombatRecovery: true,
    victoryFlag: 's25_stairwell_cleared',
    nextNodeId: 'node-s25-subcathedral-loom-explore',
    victoryNarration:
      'Storm-winds die away as the Vrolikai vanishes in black sparks and the Chasm Storm-Commander falls! Ahead stretches the crystalline **Sub-Cathedral Loom Gallery**, where three spinning Azlanti Reality Anchors bend space around the path to the Mirror Vault!',
  },

  // 3. EXPLORATION + OPTIONAL PUZZLE: SUB-CATHEDRAL LOOM GALLERY
  'node-s25-subcathedral-loom-explore': {
    id: 'node-s25-subcathedral-loom-explore',
    type: 'exploration',
    title: 'Exploration: The Sub-Cathedral Loom & Reality Anchors',
    location: 'Absalom · Sub-Cathedral Gravity Hall',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.shatteredStairwellMap,
    narration:
      'Inverted silver arches drift lazily around a gleaming First-Age harmonic console. Ahead, a six-foe planar phalanx guards the **First Reality Anchor** (Fight 2)—unless you already invoked your Session 22 Resonance Key or can uncouple the anchor conduit right here!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 3,
    restReason: 'The Loom alcove shields you from gravity-shears long enough for rapid Treat Wounds and Refocusing.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Inspect at least one Reality Anchor conduit or spatial seam before descending further.',
    hotspots: [
      {
        id: 'hs-s25-uncouple-anchor-skill',
        label: 'Uncouple the First Reality Anchor’s Gravity Conduit Remotely (Arcana or Thievery)',
        description: 'Disengage the primary First-Age stabilization pin to collapse the Anchor’s defensive barrier and bypass Fight 2.',
        exclusiveGroup: 's25-anchor-bypass',
        skill: 'arcana',
        dc: 41,
        setFlagOnSuccess: 's25_chasm_anchor_bypassed',
        outcomes: {
          criticalSuccess:
            'With a chime like shattered crystal, the Gravity Conduit disengages cleanly—dropping the six-foe Anchor Guard into a stasis bubble and bypassing Fight 2 completely!',
          success:
            'You uncouple the conduit cleanly and slip along a bypassed gravity bridge straight to the Mirror Vault!',
          failure:
            'A backlash spark trips the Sub-Cathedral alarms—prepare to smash straight through the six-foe Anchor Guard!',
        },
      },
      {
        id: 'hs-s25-uncouple-anchor-spell',
        label: 'Sever the Reality Anchor With 9th/10th-Rank Mythic Magic (Arcana / Occultism · 9th-Rank+ Spell)',
        description: 'Expend a 9th-rank or 10th-rank spell to tear open a direct passage past the six-foe Anchor Guard.',
        exclusiveGroup: 's25-anchor-bypass',
        skill: 'occultism',
        dc: 39,
        utilitySpell: { names: ['Disjunction', 'Foresight', 'Rewrite Possibility', 'Wish', 'Gate', 'Miracle', 'Primal Phenomenon'], minRank: 9 },
        setFlagOnSuccess: 's25_chasm_anchor_bypassed',
        outcomes: {
          criticalSuccess:
            'Your mythic spell unravels the Anchor’s ward-lattice effortlessly, carrying your squad past Fight 2 without a scratch!',
          success:
            'Reality bends to your will, opening a gleaming archway past the six-foe Anchor Guard directly into the Mirror Vault!',
          failure:
            'The Anchor’s Azlanti shielding absorbs the surge, locking the hall toward Fight 2.',
        },
      },
      {
        id: 'hs-s25-read-loom-chords',
        label: 'Inspect the Three-Anchor Harmonic Loom Telemetry (Occultism or Crafting)',
        description: 'Decode the four counter-harmonics needed to dismantle the Cabal’s distortion field before the Nexus doors.',
        skill: 'occultism',
        dc: 40,
        outcomes: {
          criticalSuccess:
            'You read the Azlanti architect’s own counter-chord cleanly: Gravity Lock → Temporal Null → Mirror Ground → Starstone Silence!',
          success:
            'The runes verify the Loom opens with Gravity Lock and finishes with Starstone Silence.',
          failure:
            'The shimmering First-Age script flickers out of phase, though the Loom’s four dials still invite manual deduction.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puzzle-s25-harmonic-loom',
      title: 'The Three-Anchor Harmonic Loom',
      subtitle: 'Optional Four-Dial Sub-Cathedral Deduction · Unlocks Rare Level 20 Codex of Destruction and Renewal & Finale Advantages',
      prompt:
        'Four luminous tuning-rods hum inside the Sub-Cathedral Loom, sustaining the Cabal’s spatial distortion all the way to the Nexus heart. Dampen them in exact First-Age shutdown order:',
      clueFlags: [
        { flag: 's18_failsafe_codex_recovered', hint: 'Your Pre-Earthfall Failsafe Codex lists the exact sequence: Gravity Lock → Temporal Null → Mirror Ground → Starstone Silence!' },
        { flag: 's23_planar_anchors_secured', hint: 'Axis’s ley-line calibration confirms Gravity Lock is First and Starstone Silence seals the Fourth rod!' },
      ],
      dials: [
        {
          id: 'dial-s25-1',
          label: 'First Anchor Rod (Physical Space)',
          options: ['Temporal Null', 'Gravity Lock', 'Starstone Silence', 'Mirror Ground'],
          correctOption: 'Gravity Lock',
        },
        {
          id: 'dial-s25-2',
          label: 'Second Anchor Rod (Chronology)',
          options: ['Temporal Null', 'Gravity Lock', 'Mirror Ground', 'Starstone Silence'],
          correctOption: 'Temporal Null',
        },
        {
          id: 'dial-s25-3',
          label: 'Third Anchor Rod (Reflections)',
          options: ['Starstone Silence', 'Gravity Lock', 'Mirror Ground', 'Temporal Null'],
          correctOption: 'Mirror Ground',
        },
        {
          id: 'dial-s25-4',
          label: 'Fourth Anchor Rod (Core Harmonic)',
          options: ['Gravity Lock', 'Temporal Null', 'Mirror Ground', 'Starstone Silence'],
          correctOption: 'Starstone Silence',
        },
      ],
      bypassSkill: 'occultism',
      bypassDc: 42,
      maxAttempts: 3,
      setsFlagOnSolve: 's25_reality_anchors_dismantled',
      lootReward: {
        name: 'Codex of Destruction and Renewal',
        gpValue: 70000,
        description:
          'Rare Level 20 grand First-Age grimoire released from the Loom’s core—plus harmonic stabilization granting Blessed in Session 25 Fight 4 AND catching the Level 23 Awakened Echo Off-Guard on Round 1 in Session 26!',
        equipmentSourceId: 'equipment:AVBhZdhq6qCp96Se',
      },
      solveNarration:
        'All four tuning-rods sink flush into the crystal console! The rare **Codex of Destruction and Renewal** rises from the core vault as golden clarity washes all the way down into the First Age Harmonic Nexus!',
      failNarration:
        'The tuning-rods chime sharply and seal the core vault, though the descent toward the Mirror Vault remains clear.',
    },
    nextNodeId: 'node-s25-reality-anchor-fight',
    nextLabel: 'Descend Toward the First Reality Anchor & Mirror Vault',
  },

  // 4. FIGHT 2 (BYPASSABLE VIA s25_chasm_anchor_bypassed): FIRST REALITY ANCHOR (6 FOES)
  'node-s25-reality-anchor-fight': {
    id: 'node-s25-reality-anchor-fight',
    type: 'combat',
    title: 'Fight 2: The First Reality Anchor (6-Foe Planar Guard)',
    location: 'Absalom · Sub-Cathedral Gravity Hall',
    encounter: S25_REALITY_ANCHOR_ENCOUNTER,
    allowPostCombatRecovery: true,
    victoryFlag: 's25_anchor_wave_broken',
    nextNodeId: 'node-s25-mirror-vault-fight',
    victoryNarration:
      'As the sixth defender falls and the spinning Anchor shatters into harmless golden motes, gravity snaps upright—revealing the gleaming, silver-walled **Sub-Cathedral Mirror Vault** straight ahead!',
  },

  // 5. FIGHT 3: THE SUB-CATHEDRAL MIRROR VAULT
  'node-s25-mirror-vault-fight': {
    id: 'node-s25-mirror-vault-fight',
    type: 'combat',
    title: 'Fight 3: The Sub-Cathedral Mirror Vault',
    location: 'Absalom · Hall of Broken Reflections',
    encounter: S25_MIRROR_VAULT_ENCOUNTER,
    allowPostCombatRecovery: true,
    victoryFlag: 's25_mirror_vault_cleared',
    nextNodeId: 'node-s25-ascended-champions-climax',
    victoryNarration:
      'With the Izfiitar unraveled and the Starstone-forged Adamant Sentinel silent, the final wall of mirrors parts like silver curtains—opening onto the colossal golden doors of the **First Age Harmonic Nexus**, where the Cabal’s Ascended Champions wait!',
  },
};
