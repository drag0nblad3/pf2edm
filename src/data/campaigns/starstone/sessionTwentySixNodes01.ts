import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S26_RADIANT_CHOIR_ENCOUNTER,
  S26_STARLIGHT_GALLERY_ENCOUNTER,
  S26_MASTERMIND_SANCTUM_ENCOUNTER,
} from './sessionTwentySixEncounters';

export const nodes: Record<string, SessionNode> = {
  // 1. OPENING BRIEFING: ENTERING THE FIRST AGE HARMONIC NEXUS
  'node-s26-nexus-threshold': {
    id: 'node-s26-nexus-threshold',
    type: 'conversation',
    title: 'The Radiant Heart: Entering the First Age Harmonic Nexus',
    location: 'Absalom · First Age Harmonic Nexus · Golden Threshold',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.radiantChoirThresholdMap,
    npcId: 'npc-decemvirate-envoy',
    introNarration:
      'Rested, luminous, and armed with every legend forged across twenty-five sessions, your **Level 20 squad** steps past the Sanctuary Doors into the breathtaking **First Age Harmonic Nexus**! Golden ley-rivers arc overhead like ribs of a celestial cathedral, converging on a floating diadem of living starlight—the **Crown of the First Age**—while the Decemvirate’s silver sending-voice resonates one final time inside your wayfinders!',
    startTurnId: 'turn-s26-open',
    returnNodeId: 'node-s26-radiant-choir-fight',
    nextNodeId: 'node-s26-radiant-choir-fight',
    restAvailability: 'full',
    restReason: 'Your overnight Sanctuary vigil restored full Level 20 spell slots, focus points, and Hero Points before stepping into the final four battles!',
    turns: {
      'turn-s26-open': {
        id: 'turn-s26-open',
        speakerName: 'Masked Envoy of the Decemvirate',
        speakerRole: 'Voice of the Ten · Sending-Link',
        text:
          '“Every district of Absalom can feel the Starstone singing! Inside that chamber wait the Radiant Choir, the Veiled Mastermind’s inner sanctum, and whatever ancient First-Age entity sleeps inside the Crown itself. Bring down the Mastermind, quiet the Awakened Echo, and decide once and for all what becomes of Azlant’s legacy!”',
        isTopicHub: true,
        hubPrompt: 'Activate your campaign-long relics and Session 22 Resonance Key before stepping forward:',
        options: [
          {
            id: 'opt-s26-failsafe-codex-choir',
            label: '[Session 18 Failsafe Codex + Resonance Key] Broadcast the Azlanti architects’ counter-chord to silence the Singing Gallery (Fight 2)',
            topicTag: 'Campaign Payoff Skip',
            requiresFlag: 's18_failsafe_codex_recovered',
            stayOnTurn: true,
            setsFlag: 's26_nexus_choir_silenced',
            outcomes: {
              success:
                'The Pre-Earthfall Architects’ own dissonance chord echoes down the acoustic colonnade! The starlight organ pipes fall instantly mute—unlocking a bloodless skip past the five-foe Singing Starlight Gallery (Fight 2) straight to the Veiled Mastermind’s Inner Sanctum!',
            },
          },
          {
            id: 'opt-s26-boon-swords-finale',
            label: '[Aspect of the Swords] Raise the Blade of Four Energies (Greater) and vow to break the Awakened Echo’s thunderclap',
            topicTag: 'Session 22 Legendary Boon',
            requiresFlag: 's22_boon_swords_vanguard',
            stayOnTurn: true,
            outcomes: {
              success:
                'All four elemental gems along your shifting blade blaze like a war-beacon across the Nexus—priming your squad with +2 Initiative when the Level 23 Awakened First Age Echo rises in the Grand Finale!',
            },
          },
          {
            id: 'opt-s26-boon-scrolls-finale',
            label: '[Aspect of the Scrolls] Catch the Nexus starlight across your Reflecting Shield to map twenty-five sessions of Chronicles',
            topicTag: 'Session 22 Legendary Boon',
            requiresFlag: 's22_boon_scrolls_foresight',
            stayOnTurn: true,
            outcomes: {
              success:
                'Silver reflections reveal every blind-spot in the Nexus—stripping construct resistances in Fight 1 AND catching the Level 23 Danava Titan and its four attendants Off-Guard on Round 1 in the Grand Finale!',
            },
          },
          {
            id: 'opt-s26-boon-spells-finale',
            label: '[Aspect of the Spells] Raise your Staff of Providence (True) to weave Foresight and Energy Aegis into the Starstone Core',
            topicTag: 'Session 22 Legendary Boon',
            requiresFlag: 's22_boon_spells_aegis',
            stayOnTurn: true,
            outcomes: {
              success:
                'Your Staff of Providence drinks in the blinding Starstone light—ensuring your squad enters the Level 23 Grand Finale Blessed (+1 status to attacks) against the Awakened First Age Echo!',
            },
          },
          {
            id: 'opt-s26-enter-nexus',
            label: 'Step together into the Radiant Choir Threshold!',
            concludesConversation: true,
            outcomes: {
              success:
                'Your wayfinders blaze as one as the massive chime-towers swing aside—revealing a First-Age Norn and her golden choir guards!',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: THE RADIANT CHOIR THRESHOLD
  'node-s26-radiant-choir-fight': {
    id: 'node-s26-radiant-choir-fight',
    type: 'combat',
    title: 'Fight 1: The Radiant Choir Threshold',
    location: 'First Age Harmonic Nexus · Outer Chime Hall',
    encounter: S26_RADIANT_CHOIR_ENCOUNTER,
    allowPostCombatRecovery: true,
    victoryFlag: 's26_radiant_choir_cleared',
    nextNodeId: 'node-s26-crown-antechamber-explore',
    victoryNarration:
      'The Norn’s golden scissors fall silent and the Harmonium Aegis-Colossus kneels as the chime-hall clears! Ahead lies the shimmering **Crown Antechamber**, where seven luminous star-dials orbit the road toward the Singing Gallery and the Veiled Mastermind’s Throne!',
  },

  // 3. EXPLORATION + OPTIONAL PUZZLE: CROWN ANTECHAMBER & CROWN OF SEVEN STARS
  'node-s26-crown-antechamber-explore': {
    id: 'node-s26-crown-antechamber-explore',
    type: 'exploration',
    title: 'Exploration: The Crown Antechamber & Starlight Organ',
    location: 'First Age Harmonic Nexus · Acoustic Colonnade Approach',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.singingStarlightGalleryMap,
    narration:
      'Seven golden rings revolve around a floating Azlanti pedestal overlooking the **Singing Starlight Gallery** (Fight 2). Unless you already broadcast the Pre-Earthfall Failsafe Codex to silence the five-foe Choir—or can dampen the Starlight Organ pipes right here—you will have to fight through the gallery before reaching the Veiled Mastermind!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 3,
    restReason: 'The resonant dome buys brief 10-minute recovery windows while the Split-Astrolabe spins toward critical alignment.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Inspect at least one acoustic valve or Crown star-ring before advancing to the Sanctum.',
    hotspots: [
      {
        id: 'hs-s26-dampen-organ-skill',
        label: 'Dampen the Starlight Organ’s Master Resonator Pipes (Performance, Crafting, or Arcana)',
        description: 'Strike the exact counter-harmonic across the golden pipes to silence the five-foe Singing Starlight Gallery (Fight 2).',
        exclusiveGroup: 's26-choir-bypass',
        skill: 'arcana',
        dc: 42,
        setFlagOnSuccess: 's26_nexus_choir_silenced',
        outcomes: {
          criticalSuccess:
            'A pure silent wave sweeps down the colonnade, shattering the five-foe Choir’s harmonic tether and bypassing Fight 2 completely!',
          success:
            'The great starlight pipes dim into quiet hums—letting your squad slip past Fight 2 straight to the Veiled Mastermind’s Inner Sanctum!',
          failure:
            'A discordant shriek echoes down the colonnade, alerting the five horrors of the Singing Starlight Gallery!',
        },
      },
      {
        id: 'hs-s26-dampen-organ-spell',
        label: 'Mute the Gallery With High-Rank Sonic or Abjuration Magic (Occultism / Divine · 9th-Rank+ Spell)',
        description: 'Expend a 9th-rank or 10th-rank spell to collapse the Gallery’s resonance and bypass Fight 2.',
        exclusiveGroup: 's26-choir-bypass',
        skill: 'religion',
        dc: 40,
        utilitySpell: { names: ['Disjunction', 'Miracle', 'Wish', 'Rewrite Possibility', 'Prismatic Sphere', 'Foresight'], minRank: 9 },
        setFlagOnSuccess: 's26_nexus_choir_silenced',
        outcomes: {
          criticalSuccess:
            'Your mythic spell turns the entire acoustic hall into serene silence—bypassing Fight 2 effortlessly!',
          success:
            'The Gallery’s wards fall mute, clearing a direct stride to the Veiled Mastermind’s Throne!',
          failure:
            'The Starstone organ pipes shatter your dampener, summoning the five-foe Choir.',
        },
      },
      {
        id: 'hs-s26-trace-seven-acts',
        label: 'Trace the Campaign’s Four Great Turning Points on the Crown Pedestal (Society or Lore)',
        description: 'Verify the exact sequence binding the Crown of Seven Stars to your squad’s Chronicles.',
        skill: 'society',
        dc: 40,
        outcomes: {
          criticalSuccess:
            'The golden star-dials answer your memories cleanly: Absalom’s Vaults → Azlant’s Reefs → Axis’s Law → Starstone Nexus!',
          success:
            'Your Chronicles confirm the Crown’s sequence: Absalom’s Vaults, Azlant’s Reefs, Axis’s Law, Starstone Nexus.',
          failure:
            'Blinding starlight dances across the pedestal, though the four star-rings still invite manual alignment.',
        },
      },
    ],
    // All five Harmonic Echoes, or any four with the Horologist’s tuning fork standing in for the fifth.
    derivedFlags: [
      { requiresAll: ['s4_triangulation_cache_opened', 's7_ballast_equalized', 's14_scarab_hymn_sung', 's18_escapement_synced', 's23_stabilizer_pylons_tuned'], setsFlag: 's26_starstone_chord_mastered' },
      { requiresAll: ['s7_ballast_equalized', 's14_scarab_hymn_sung', 's18_escapement_synced', 's23_stabilizer_pylons_tuned', 's11_tuning_fork_claimed'], setsFlag: 's26_starstone_chord_mastered' },
      { requiresAll: ['s4_triangulation_cache_opened', 's14_scarab_hymn_sung', 's18_escapement_synced', 's23_stabilizer_pylons_tuned', 's11_tuning_fork_claimed'], setsFlag: 's26_starstone_chord_mastered' },
      { requiresAll: ['s4_triangulation_cache_opened', 's7_ballast_equalized', 's18_escapement_synced', 's23_stabilizer_pylons_tuned', 's11_tuning_fork_claimed'], setsFlag: 's26_starstone_chord_mastered' },
      { requiresAll: ['s4_triangulation_cache_opened', 's7_ballast_equalized', 's14_scarab_hymn_sung', 's23_stabilizer_pylons_tuned', 's11_tuning_fork_claimed'], setsFlag: 's26_starstone_chord_mastered' },
      { requiresAll: ['s4_triangulation_cache_opened', 's7_ballast_equalized', 's14_scarab_hymn_sung', 's18_escapement_synced', 's11_tuning_fork_claimed'], setsFlag: 's26_starstone_chord_mastered' },
    ],
    optionalPuzzle: {
      id: 'puzzle-s26-crown-seven-stars',
      title: 'The Crown of Seven Stars',
      subtitle: 'Final Campaign Deduction · Unlocks Level 20 Apex Beguiling Crown & Blessed in BOTH Fight 3 and the Level 23 Grand Finale',
      prompt:
        'Four luminous star-rings crown the Nexus pedestal, mirroring the four culminating realms that led your Pathfinder Chronicles to this final threshold. Align them in exact campaign order. The Harmonic Echoes you carry (Stone, Tide, Sun, Glass, Law) hum along: with all five, or four and the Horologist’s tuning fork, your squad can also sound the Starstone Chord when you leave this chamber.',
      clueFlags: [
        { flag: 's4_triangulation_cache_opened', hint: 'Harmonic Echo I — STONE (Session 4): Cairnlands bedrock hums in resonance with the First Star-Ring (Absalom’s Vaults).' },
        { flag: 's7_ballast_equalized', hint: 'Harmonic Echo II — TIDE (Session 7): Aroden’s Arch answers the deep waters of the Second Star-Ring (Azlant’s Reefs).' },
        { flag: 's11_tuning_fork_claimed', hint: 'Azlanti Harmonic Tuning Fork (Session 11): Its pure tone can stand in for one Echo you never found.' },
        { flag: 's14_scarab_hymn_sung', hint: 'Harmonic Echo III — SUN (Session 14): Akhet-Ra’s Singing Scarab remembers the planetary warning choir.' },
        { flag: 's18_escapement_synced', hint: 'Harmonic Echo IV — GLASS (Session 18): Talmandor’s stilled clockwork aligns the Second Star-Ring (Azlant’s Reefs).' },
        { flag: 's23_stabilizer_pylons_tuned', hint: 'Harmonic Echo V — LAW (Session 23): Axis’s platinum equation ring locks the Third Star-Ring (Axis’s Law).' },
        { flag: 's22_boon_scrolls_foresight', hint: 'Your Scrolls Resonance Key and Reflecting Shield mirror the final alignment: Absalom’s Vaults → Azlant’s Reefs → Axis’s Law → Starstone Nexus!' },
        { flag: 's25_reality_anchors_dismantled', hint: 'Your dismantled Reality Anchors confirm Absalom’s Vaults opens the ring and Starstone Nexus crowns the fourth!' },
      ],
      dials: [
        {
          id: 'dial-s26-1',
          label: 'First Star-Ring (Origin)',
          options: ['Axis’s Law', 'Absalom’s Vaults', 'Starstone Nexus', 'Azlant’s Reefs'],
          correctOption: 'Absalom’s Vaults',
        },
        {
          id: 'dial-s26-2',
          label: 'Second Star-Ring (Shattered Continent)',
          options: ['Azlant’s Reefs', 'Absalom’s Vaults', 'Starstone Nexus', 'Axis’s Law'],
          correctOption: 'Azlant’s Reefs',
        },
        {
          id: 'dial-s26-3',
          label: 'Third Star-Ring (Outer Sphere)',
          options: ['Starstone Nexus', 'Absalom’s Vaults', 'Axis’s Law', 'Azlant’s Reefs'],
          correctOption: 'Axis’s Law',
        },
        {
          id: 'dial-s26-4',
          label: 'Fourth Star-Ring (Capstone)',
          options: ['Absalom’s Vaults', 'Azlant’s Reefs', 'Axis’s Law', 'Starstone Nexus'],
          correctOption: 'Starstone Nexus',
        },
      ],
      bypassSkill: 'society',
      bypassDc: 42,
      maxAttempts: 3,
      setsFlagOnSolve: 's26_first_age_crown_attuned',
      lootReward: {
        name: 'Beguiling Crown',
        gpValue: 80000,
        description:
          'Level 20 apex Charisma crown of living First-Age starlight—plus Nexus attunement starting your squad Blessed (+1 attacks) in BOTH the Veiled Mastermind Sanctum (Fight 3) and the Level 23 Danava Titan Grand Finale (Fight 4)!',
        equipmentSourceId: 'equipment:4BDf1LVyQyNyOwka',
      },
      solveNarration:
        'All four star-rings flare in blinding harmony! The **Beguiling Crown** settles into your squad’s keeping as golden First-Age starlight crowns your wayfinders—blessing you for BOTH the Veiled Mastermind’s Sanctum and the Level 23 Awakened Echo ahead!',
      failNarration:
        'The star-rings lock with a resonant chime, sealing the crown vault while leaving the road to the Inner Sanctum open.',
    },
    nextNodeId: 'node-s26-starlight-gallery-fight',
    nextLabel: 'Advance Toward the Singing Gallery & Inner Sanctum',
  },

  // 4. FIGHT 2 (BYPASSABLE VIA s26_nexus_choir_silenced): SINGING STARLIGHT GALLERY (5 FOES)
  'node-s26-starlight-gallery-fight': {
    id: 'node-s26-starlight-gallery-fight',
    type: 'combat',
    title: 'Fight 2: The Singing Starlight Gallery (5-Foe Choir)',
    location: 'First Age Harmonic Nexus · Acoustic Colonnade',
    encounter: S26_STARLIGHT_GALLERY_ENCOUNTER,
    allowPostCombatRecovery: true,
    victoryFlag: 's26_starlight_gallery_cleared',
    nextNodeId: 'node-s26-mastermind-sanctum-fight',
    victoryNarration:
      'As the Skulltaker crumbles and the last Eseneth drops its tuning-spear, the starlight organ falls silent. Directly ahead spins the colossal Split-Astrolabe—and the **Veiled Mastermind’s Inner Sanctum**!',
  },

  // 5. FIGHT 3: THE VEILED MASTERMIND'S INNER SANCTUM (Severe 120 XP)
  'node-s26-mastermind-sanctum-fight': {
    id: 'node-s26-mastermind-sanctum-fight',
    type: 'combat',
    title: 'Fight 3: The Veiled Mastermind’s Inner Sanctum',
    location: 'First Age Harmonic Nexus · Split-Astrolabe Throne',
    encounter: S26_MASTERMIND_SANCTUM_ENCOUNTER,
    allowPostCombatRecovery: true,
    victoryFlag: 's26_mastermind_sanctum_cleared',
    nextNodeId: 'node-s26-crown-finale-fight',
    victoryNarration:
      'The Split-Astrolabe shatters in a rain of molten bronze as the **Avatar of the Veiled Mastermind** collapses! Yet in their dying breath, the Mastermind slams the broken astrolabe core straight into the floating **Crown of the First Age**—and the entire Nexus erupts in blinding white-gold thunder as the **Level 23 Awakened First Age Echo (Danava Titan)** and its four Nexus attendants rise for the final battle of the campaign!',
  },

  // 5B. MAJOR ALTERNATE ROUTE: THE FIVE-ECHO HARMONIC CONCORDANCE (Bypasses Choir & Mastermind Sanctum · 160 XP!)
  'node-s26-harmonic-concordance': {
    id: 'node-s26-harmonic-concordance',
    type: 'exploration',
    title: 'Alternate Climax Approach: The Starstone Chord Concordance',
    location: 'First Age Harmonic Nexus · Resonance Bridge of the Five Echoes',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.veiledMastermindSanctumMap,
    narration:
      'STONE from the Cairnlands, TIDE from Aroden’s Arch, SUN from Wati’s Singing Scarab, GLASS from Talmandor’s Wake, and LAW from Axis—every keynote of the First Age erupts from your wayfinders in a single blazing **Starstone Chord**! The five-foe Singing Starlight Gallery falls mute on the spot, the colossal Split-Astrolabe cracks cleanly in two, and the Veiled Mastermind’s Avatar is banished back into the Outer Sphere screaming as the true Nexus core opens directly before you! Claim the Mastermind’s dropped mythic blade *Temperbrand* and quiet the First Age Echo’s memory-swarms before stepping onto the final dais!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes inside the golden harmonic bridge to Treat Wounds, Refocus, and prepare for the Level 23 Danava Titan Grand Finale!',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Claim Temperbrand or stabilize the Starstone Chord resonance before entering the Level 23 Grand Finale.',
    hotspots: [
      {
        id: 'hs-s26-concordance-temperbrand',
        label: 'Claim the Mythic Blade Temperbrand From the Shattered Split-Astrolabe (Arcana)',
        description: 'Draw the blazing Level 20 sword Temperbrand free from the cracked astrolabe pedestal as the Veiled Mastermind’s wards unravel in golden chords. Mistime it and the last ward burns whoever holds the hilt.',
        skill: 'arcana',
        dc: 38,
        alternateLore: { names: ['Azlanti', 'Pathfinder Society'], dc: 36 },
        setFlagOnSuccess: 's26_first_age_crown_attuned',
        lootFound: {
          name: 'Temperbrand',
          gpValue: 70000,
          description: 'Unique Level 20 +3 major striking greater flaming grievous mythic weapon claimed cleanly when the Starstone Chord shattered the Veiled Mastermind’s sanctum.',
          equipmentSourceId: 'equipment:596xrLHt1Sx0p7Pm',
        },
        lootOnFailure: true,
        failureTrap: {
          name: 'Astrolabe Backlash',
          level: 20,
          traits: ['magical', 'fire'],
          catches: 'opener',
          save: 'reflex',
          dc: 40,
          basicSave: true,
          damage: [{ formula: '14d6', type: 'fire' }],
          lasting: { name: 'scorched hands (Clumsy 1)', minutes: 60, clumsy: 1 },
        },
        outcomes: {
          criticalSuccess:
            'The blazing mythic blade *Temperbrand* leaps smoothly into your hand as golden fire seals your squad’s resolve (+1 Blessed for the Grand Finale)!',
          success:
            'You draw *Temperbrand* free from the shattered astrolabe throne while the Starstone Chord rings steady across the dome!',
          failure:
            'The last ward flares white-hot up the blade as you wrench it loose. *Temperbrand* is yours, at a price!',
        },
      },
      {
        id: 'hs-s26-concordance-calm-swarms',
        label: 'Sustain the Five-Echo Chord to Dissolve the Starstone Memory-Swarm (Performance)',
        description: 'Hold the pre-Earthfall warning harmony clear across the threshold so the restless Starstone Memory-Swarm dissolves into peaceful starlight before the Danava Titan rises.',
        skill: 'performance',
        dc: 38,
        alternateLore: { names: ['Music', 'Azlanti'], dc: 36 },
        setFlagOnSuccess: 's26_nexus_choir_silenced',
        outcomes: {
          success:
            'Pure, luminous harmony sweeps the final dais—dissolving the right-flank Starstone Memory-Swarm into drifting gold motes and preparing the Crown for the **Open Road Accord**!',
          failure:
            'The echoes tremble briefly, yet your mastered Starstone Chord still dissolves one Memory-Swarm before the Danava Titan rises!',
        },
      },
    ],
    nextNodeId: 'node-s26-crown-finale-fight',
    nextLabel: 'Step Onto the Grand Finale Dais Carrying the Starstone Chord!',
  },
};
