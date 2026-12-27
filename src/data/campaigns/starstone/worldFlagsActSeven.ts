import type { WorldFlagMetadata } from '../../../types/pf2e';

/**
 * Act VII · Crown of the First Age World Flags (Sessions 25–26)
 */
export const ACT_SEVEN_WORLD_FLAGS: Record<string, WorldFlagMetadata> = {
  // --- SESSION 25: DESCENT INTO THE STARSTONE ECHO ---
  s25_stairwell_cleared: {
    flag: 's25_stairwell_cleared',
    title: 'Cleared the Shattered Chasm Stairwell',
    category: 'combat',
    summary: 'Fought through the opening extraplanar garrison guarding the impossible stairwell beneath the Starstone Cathedral.',
    rippleEffect: 'Secures the Sky Hammer and opens the approach to the Three-Anchor Harmonic Loom.',
  },
  s25_chasm_anchor_bypassed: {
    flag: 's25_chasm_anchor_bypassed',
    title: 'Bypassed the First Reality Anchor Guard',
    category: 'intel',
    summary: 'Used your Session 22 Legendary Resonance Key or mythic planar craft to sever the First Reality Anchor without triggering its six-foe defensive wave.',
    rippleEffect: 'Bypasses Fight 2 (6-foe First Reality Anchor wave) bloodlessly, preserving 10th-rank spells for the Ascended Champions!',
  },
  s25_anchor_wave_broken: {
    flag: 's25_anchor_wave_broken',
    title: 'Shattered the First Reality Anchor Guard',
    category: 'combat',
    summary: 'Defeated the six-foe planar garrison defending the First Reality Anchor.',
    rippleEffect: 'Breaks the outer spatial distortion sealing the Sub-Cathedral Mirror Vault.',
  },
  s25_reality_anchors_dismantled: {
    flag: 's25_reality_anchors_dismantled',
    title: 'Aligned the Three-Anchor Harmonic Loom',
    category: 'relic',
    summary: 'Solved the Three-Anchor Harmonic Loom beneath the Starstone Cathedral to claim the rare Codex of Destruction and Renewal and collapse the Cabal’s spatial distortion.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in Session 25 Fight 4 and catches the Awakened First Age Echo Off-Guard on Round 1 in the Session 26 Grand Finale!',
  },
  s25_mirror_vault_cleared: {
    flag: 's25_mirror_vault_cleared',
    title: 'Conquered the Sub-Cathedral Mirror Vault',
    category: 'combat',
    summary: 'Defeated the guardians of the reflective Mirror Vault beneath the Starstone Cathedral.',
    rippleEffect: 'Secures the Greater Monolith Mantle and opens the threshold to the Ascended Champions.',
  },
  s25_subcathedral_secured: {
    flag: 's25_subcathedral_secured',
    title: 'Conquered the Sub-Cathedral & Ascended Champions',
    category: 'combat',
    summary: 'Defeated the Pale Arbiter (Level 21 Grim Reaper), the Corrupted Starstone Pleroma, and Grand Veil-Cantor Seraphine to clear the threshold of the First Age Harmonic Nexus.',
    rippleEffect: 'Unlocks the golden Sanctuary doors into Session 26 (Crown of the First Age) and grants +2 Initiative entering the Radiant Choir Threshold!',
    npcUpdates: [
      {
        npcId: 'npc-decemvirate',
        newAttitude: 'Helpful',
        note: 'Stands behind your squad as living legends of the Pathfinder Society at the brink of the First Age Nexus.',
      },
    ],
  },

  // --- SESSION 26: CROWN OF THE FIRST AGE (GRAND FINALE) ---
  s26_radiant_choir_cleared: {
    flag: 's26_radiant_choir_cleared',
    title: 'Breached the Radiant Choir Threshold',
    category: 'combat',
    summary: 'Overcame the golden celestial-harmonic vanguard defending the outer threshold of the First Age Nexus.',
    rippleEffect: 'Claims the Greater Chromatic Robe and opens the Crown Antechamber.',
  },
  s26_nexus_choir_silenced: {
    flag: 's26_nexus_choir_silenced',
    title: 'Silenced the Singing Starlight Choir',
    category: 'intel',
    summary: 'Combined the Pre-Earthfall Failsafe Codex, Session 22 Resonance Key, or mythic counter-harmonics to quiet the five-foe Choir blocking the inner sanctum.',
    rippleEffect: 'Bypasses Fight 2 (Singing Starlight Gallery) cleanly, saving full mythic resources for the Veiled Mastermind and the Level 23 Awakened First Age Echo!',
  },
  s26_starlight_gallery_cleared: {
    flag: 's26_starlight_gallery_cleared',
    title: 'Cleared the Singing Starlight Gallery',
    category: 'combat',
    summary: 'Fought through the five-foe Starlight Choir guarding the inner galleries of the First Age Nexus.',
    rippleEffect: 'Breaks through to the Veiled Mastermind’s Inner Sanctum.',
  },
  s26_first_age_crown_attuned: {
    flag: 's26_first_age_crown_attuned',
    title: 'Attuned the Crown of Seven Stars',
    category: 'relic',
    summary: 'Aligned the seven-era First Age Nexus puzzle to claim the apex Beguiling Crown and bind the Nexus’s golden radiance to your squad.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in BOTH the Veiled Mastermind Sanctum (Fight 3) and the Level 23 Danava Titan Grand Finale (Fight 4)!',
  },
  s26_mastermind_sanctum_cleared: {
    flag: 's26_mastermind_sanctum_cleared',
    title: 'Shattered the Veiled Mastermind’s Inner Sanctum',
    category: 'combat',
    summary: 'Defeated the Veiled Mastermind and their inner court at the doorstep of the First Age Echo.',
    rippleEffect: 'Claims the mythic blade Temperbrand and opens the final dais of the Awakened First Age Echo.',
  },
  s26_first_age_echo_defeated: {
    flag: 's26_first_age_echo_defeated',
    title: 'Defeated the Awakened First Age Echo',
    category: 'combat',
    summary: 'Toppled the Level 23 Awakened First Age Echo (Danava Titan) and its four temporal and aberration attendants inside the 36×48 Colossal Harmonic Nexus!',
    rippleEffect: 'Saves Absalom and the Inner Sea from First-Age dominion and places the final fate of the Crown of the First Age in your squad’s hands!',
    npcUpdates: [
      {
        npcId: 'npc-ambrus-valsin',
        newAttitude: 'Helpful',
        note: 'Inscribes your names on the golden cover of the Pathfinder Chronicles as the saviors of Absalom.',
      },
      {
        npcId: 'npc-tessa-vane',
        newAttitude: 'Helpful',
        note: 'Publishes the definitive twenty-six-chapter Chronicle of the Starstone Echo in your squad’s honor.',
      },
    ],
  },
  s26_crown_shattered: {
    flag: 's26_crown_shattered',
    title: 'Epilogue Ending · Shattered the Azlanti Relay Network Forever',
    category: 'faction',
    summary: 'Destroyed the Crown of the First Age so no empire, alghollthu, or would-be god can ever weaponize the Starstone’s harmonic network again.',
    rippleEffect: 'Frees Golarion permanently from First-Age relays; Absalom enters a new era of mortal self-determination.',
  },
  s26_crown_bound_society: {
    flag: 's26_crown_bound_society',
    title: 'Epilogue Ending · Bound the Crown to the Pathfinder Society & Axis',
    category: 'alliance',
    summary: 'Entrusted the stabilized Harmonic Nexus to joint Decemvirate and Axiomite stewardship as an eternal planar ward protecting the Inner Sea.',
    rippleEffect: 'Establishes the Grand Lodge as Golarion’s supreme guardian of planar peace for centuries to come.',
  },
  s26_crown_starlight_released: {
    flag: 's26_crown_starlight_released',
    title: 'Epilogue Ending · Released the Starlight to Heal the Inner Sea',
    category: 'relic',
    summary: 'Expended the Crown’s millennia of stored radiance in one transcendent wave across Golarion, mending Earthfall’s scars and sealing every planar tear.',
    rippleEffect: 'Blossoms new golden reefs across Azlant and quiets every rift from Absalom to Osirion in living legend.',
  },
  s26_starstone_chord_mastered: {
    flag: 's26_starstone_chord_mastered',
    title: 'Mastered the Five-Echo Starstone Concordance',
    category: 'relic',
    summary: 'Unified all five First-Age Harmonic Echoes (Stone, Tide, Sun, Glass, and Law) with the Horologist’s Orichalcum Tuning Fork inside the Nexus.',
    rippleEffect: 'Unlocks the Harmonic Concordance route bypassing the Starlight Gallery and Mastermind Sanctum, thins the Grand Finale Echo Swarm, and unlocks the Secret Fourth Ending!',
  },
  s26_open_road_accord_ending: {
    flag: 's26_open_road_accord_ending',
    title: 'Secret Epilogue Ending · The Open Road Accord',
    category: 'alliance',
    summary: 'Retuned the Crown of the First Age into a shared mortal beacon—uniting Absalom, Alkenstar, Osirion, and the Pathfinder Society so no single empire or cabal can ever monopolize the Starstone’s song.',
    rippleEffect: 'Transforms the First-Age relay network into a permanent civic sanctuary for travelers and scholars across Golarion.',
  },
};
