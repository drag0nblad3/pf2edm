import type { WorldFlagMetadata } from '../../../types/pf2e';

/**
 * Act V · The Shattered Continent World Flags (Sessions 17–20)
 */
export const ACT_FIVE_WORLD_FLAGS: Record<string, WorldFlagMetadata> = {
  // --- SESSION 17: VOYAGE TO THE DROWNED SPIRES ---
  s17_shoals_bypassed: {
    flag: 's17_shoals_bypassed',
    title: 'Threaded the Rime-Glass Shoals Unscathed',
    category: 'intel',
    summary: 'Followed Hydrographer Corin Vance’s hydrographic soundings through the deep slack-water channel past the Iceberg Reef.',
    rippleEffect: 'Bypasses the Rime-Glass Shoals ambush bloodlessly and preserves ship hull integrity!',
  },
  s17_picket_spotted: {
    flag: 's17_picket_spotted',
    title: 'Spotted the Drowned Spire Picket From the Crow’s Nest',
    category: 'intel',
    summary: 'Tracked submerged bioluminescent wake-lines before breaching the Azlanti sea-wall.',
    rippleEffect: 'Catches the Drowned Spire Outer Picket Off-Guard on Round 1!',
  },
  s17_calisro_depth_bells: {
    flag: 's17_calisro_depth_bells',
    title: 'Unlocked the First Age Diving-Bell Lockers',
    category: 'relic',
    summary: 'Aligned the Four-Current Astrolabe Helm to recover pressure-warded Azlanti bathysphere bells and the Greater Trident of the Azarketis.',
    rippleEffect: 'Grants +2 Initiative in the Session 17 Climax and enables a silent-running bypass past the Abyssal Kraken in Session 20!',
  },
  s17_breakwater_climax_won: {
    flag: 's17_breakwater_climax_won',
    title: 'Broke the Alghollthu Breakwater Vanguard',
    category: 'combat',
    summary: 'Defeated Vanguard Lord Zel-Khar (Vidileth), a Gargantuan Benthic Worm, and twin Nymolus stalkers to establish a Pathfinder anchorage in shattered Azlant.',
    rippleEffect: 'Advances the squad to Level 15 and intercepts the looping distress chime from Talmandor’s Wake.',
    npcUpdates: [
      {
        npcId: 'npc-calisro-benarry',
        newAttitude: 'Helpful',
        note: 'Swore her expedition fleet to hold Shattered Spire Cove as your squad delves deeper into Azlant.',
      },
    ],
  },

  // --- SESSION 18: THE CLOCKWORK LIBRARY OF TALMANDOR'S WAKE ---
  s18_loop_cadence_timed: {
    flag: 's18_loop_cadence_timed',
    title: 'Timed the Seventeen-Minute Clockwork Loop',
    category: 'intel',
    summary: 'Mapped the exact gear-reset intervals inside Talmandor’s Wake entry rotunda.',
    rippleEffect: 'Grants +2 circumstance to Initiative against the Looping Entry Rotunda guardians!',
  },
  s18_frozen_stacks_bypassed: {
    flag: 's18_frozen_stacks_bypassed',
    title: 'Stepped Out of Phase Past the Frozen Stacks',
    category: 'relic',
    summary: 'Synced Aroden’s Arch’s First Age chronometer to slip past the Archive Rune Dragon and Akhana wardens.',
    rippleEffect: 'Bypasses Fight 2 bloodlessly and rescues Field-Archivist Lyra Morn ahead of the next reset!',
  },
  s18_pendulum_braked: {
    flag: 's18_pendulum_braked',
    title: 'Engaged the Pendulum Vault Counterweights',
    category: 'intel',
    summary: 'Jammed the upper brass escapement gears before crossing the Pendulum Vault span.',
    rippleEffect: 'Leaves the Clockwork Dragon and Spiral Centurions Off-Guard on Round 1!',
  },
  s18_escapement_synced: {
    flag: 's18_escapement_synced',
    title: 'Synchronized the Grand Escapement Chronometer',
    category: 'relic',
    summary: 'Aligned Dawn-Bell → Zenith-Gear → Dusk-Chime → Earthfall-Stop to stabilize time inside the library.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) against the Bythos time-aeon in the Session 18 Climax!',
  },
  s18_failsafe_codex_recovered: {
    flag: 's18_failsafe_codex_recovered',
    title: 'Recovered the Pre-Earthfall Architects’ Failsafe Codex',
    category: 'relic',
    summary: 'Rescued Field-Archivist Lyra Morn and secured the original First Age counter-harmonic kill-switch.',
    rippleEffect: 'Unlocks a peaceful bypass in Session 19’s Resonant Gallery and disrupts the Drowned Pact defenders in Session 20!',
    npcUpdates: [
      {
        npcId: 'npc-sorrina-westyr',
        newAttitude: 'Helpful',
        note: 'Commended your rescue of Lyra Morn’s Grand Archive team and began preparing Absalom’s Vault of Keys wards.',
      },
    ],
  },

  // --- SESSION 19: CITADEL OF THE GLASS CHOIR ---
  s19_resonant_gallery_bypassed: {
    flag: 's19_resonant_gallery_bypassed',
    title: 'Harmonized the Gallery of Six Elements',
    category: 'relic',
    summary: 'Intoned the Talmandor Failsafe chord alongside Echo-Cantor Aurel-Vesh to pass the crystal azatas in peace.',
    rippleEffect: 'Bypasses Fight 2 bloodlessly, preserving full squad resources for the Cabal Apse and Glass Choir Climax!',
  },
  s19_cabal_flanked: {
    flag: 's19_cabal_flanked',
    title: 'Outflanked the Split-Astrolabe Choir Breachers',
    category: 'intel',
    summary: 'Used the upper acoustic choir-loft galleries to drop behind the Cabal’s siphon team.',
    rippleEffect: 'Grants +2 circumstance to Initiative against the Split-Astrolabe Siphon-Team!',
  },
  s19_glass_organ_tuned: {
    flag: 's19_glass_organ_tuned',
    title: 'Tuned the Four-Octave Glass Organ',
    category: 'relic',
    summary: 'Sounded Sub-Bass → Crystal-Alto → Star-Tenor → Prime-Chord across the cathedral pipes, unlocking the Radiant Prism.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in the Glass Choir Climax!',
  },
  s19_prime_cipher_claimed: {
    flag: 's19_prime_cipher_claimed',
    title: 'Claimed the Prime Harmonic Cipher',
    category: 'combat',
    summary: 'Overcame the Gargantuan Radiant Warden and Prime Cantor Okenevem to secure Azlant’s master tuning key.',
    rippleEffect: 'Advances the squad to Level 16 and shatters Veiled Master Xal-Oroth’s resonance barrier in Session 20!',
    npcUpdates: [
      {
        npcId: 'npc-kreighton-shaine',
        newAttitude: 'Helpful',
        note: 'Marvels at the intact Prime Harmonic Cipher—the greatest First Age artifact recovered in a century.',
      },
    ],
  },

  // --- SESSION 20: THE ALGHOLLTHU BARGAIN (ACT V FINALE) ---
  s20_kraken_bypassed: {
    flag: 's20_kraken_bypassed',
    title: 'Slipped Silent-Running Past the Abyssal Kraken',
    category: 'intel',
    summary: 'Piloted Calisro’s warded depth bells along the cold thermal shelf without rousing the Pressure-Lock Kraken.',
    rippleEffect: 'Conserves full spell slots and hit points ahead of the Drowned Pact and Veiled Master Climax!',
  },
  s20_abyssal_tether_cut: {
    flag: 's20_abyssal_tether_cut',
    title: 'Severed the Abyssal Trench Resonance Valves',
    category: 'relic',
    summary: 'Triggered Pressure-Bleed → Ward-Seal → Tether-Cut → Signal-Home inside the abyssal control vault.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in the Act V Finale and clears the sending channel to Absalom!',
  },
  s20_alghollthu_climax_won: {
    flag: 's20_alghollthu_climax_won',
    title: 'Ended the Alghollthu Bargain',
    category: 'combat',
    summary: 'Slew Veiled Master Xal-Oroth and the Split-Astrolabe High Prelate inside Azlant’s drowned abyssal sanctum.',
    rippleEffect: 'Elevates the squad to Level 17 and launches Act VI · Storm Over Absalom (Session 21: Siege of the Vault of Keys)!',
  },
  s20_absalom_vault_reinforced: {
    flag: 's20_absalom_vault_reinforced',
    title: 'Sent Prime Cipher Warnings Directly to the Vault of Keys',
    category: 'faction',
    summary: 'Transmitted the Talmandor Failsafe harmonics straight to Ambrus Valsin and Sorrina Westyr inside Skyreach.',
    rippleEffect: 'Reinforces the Grand Lodge reliquary wards ahead of Act VI · Session 21!',
  },
  s20_fleet_recall_ordered: {
    flag: 's20_fleet_recall_ordered',
    title: 'Rallied Calisro’s Fleet & Kortos Wards Back to Absalom',
    category: 'alliance',
    summary: 'Dispatched fast Pathfinder cutters and Osirian ward-envoys ahead of your return crossing to fortify Absalom’s harbor.',
    rippleEffect: 'Brings allied maritime and Osirian reinforcements into Act VI’s defense of Absalom!',
  },
};
