import type { WorldFlagMetadata } from '../../../types/pf2e';

/**
 * Act VI · Storm Over Absalom World Flags (Sessions 21–24)
 */
export const ACT_SIX_WORLD_FLAGS: Record<string, WorldFlagMetadata> = {
  // --- SESSION 21: SIEGE OF THE VAULT OF KEYS ---
  s21_courtyard_breach_won: {
    flag: 's21_courtyard_breach_won',
    title: 'Broke the Skyreach Courtyard Breach',
    category: 'combat',
    summary: 'Defeated the Split-Astrolabe Siege-Marshal and twin Seraptis demons storming Skyreach’s courtyard.',
    rippleEffect: 'Reclaims the Grand Lodge outer approach and secures the Commandant’s Scabbard.',
  },
  s21_tunnel_collapsed: {
    flag: 's21_tunnel_collapsed',
    title: 'Sealed the Subterranean Siphon-Tunnel',
    category: 'intel',
    summary: 'Triggered Sorrina Westyr’s foundation wards or high-rank wardcraft to collapse the Cabal’s cellar sapping tunnel.',
    rippleEffect: 'Bypasses Fight 2 (Subterranean Siphon-Tunnel) bloodlessly and preserves full squad resources for the Reliquary Steps and Vault Climax!',
  },
  s21_siphon_tunnel_cleared: {
    flag: 's21_siphon_tunnel_cleared',
    title: 'Cleared the Subterranean Siphon-Tunnel',
    category: 'combat',
    summary: 'Destroyed the Cabal’s subterranean sapping force beneath Skyreach’s foundations.',
    rippleEffect: 'Cuts off the enemy flanking route beneath the Vault of Keys.',
  },
  s21_reliquary_flank_secured: {
    flag: 's21_reliquary_flank_secured',
    title: 'Secured the Upper Reliquary Balconies',
    category: 'alliance',
    summary: 'Coordinated Dalen Korr’s Cairnlands scouts and Marcos Farabellus’s initiates to seize the high galleries above the Vault stairs.',
    rippleEffect: 'Catches the 6-foe Split-Astrolabe siege wave Off-Guard on Round 1 in Fight 3!',
  },
  s21_reliquary_steps_held: {
    flag: 's21_reliquary_steps_held',
    title: 'Held the Reliquary Steps',
    category: 'combat',
    summary: 'Routed the six-foe Split-Astrolabe siege wave assaulting the Vault of Keys stairway.',
    rippleEffect: 'Opens the inner Vault doors and claims the Crown of Intellect.',
  },
  s21_vault_wards_locked: {
    flag: 's21_vault_wards_locked',
    title: 'Locked the Four-Key Reliquary Ward-Console',
    category: 'relic',
    summary: 'Aligned Swords-Seal → Scrolls-Cipher → Spells-Anchor → Starstone-Key to reclaim the Vault of Keys’ First Age defense matrix and recover the Chronomancer Staff.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) against Melisandre Vex and Ancient Conspirator Dragon Vael-Korith in the Session 21 Climax!',
  },
  s21_vault_of_keys_saved: {
    flag: 's21_vault_of_keys_saved',
    title: 'Defended the Vault of Keys Against the Split-Astrolabe Siege',
    category: 'combat',
    summary: 'Defeated Grand Arch-Cantor Melisandre Vex, Ancient Conspirator Dragon Vael-Korith, and the Oathbreaker Vault-Champion inside Skyreach’s deep reliquary.',
    rippleEffect: 'Elevates the squad to Level 18, earns the Decemvirate’s personal summons, and opens the Maze of the Open Road (Session 22)!',
    npcUpdates: [
      {
        npcId: 'npc-ambrus-valsin',
        newAttitude: 'Helpful',
        note: 'Hauls you up onto Skyreach’s ramparts as living legends who saved the Grand Lodge’s deepest sanctuary.',
      },
      {
        npcId: 'npc-marcos',
        newAttitude: 'Helpful',
        note: 'Unseals the Maze of the Open Road personally to walk beside your squad in Session 22.',
      },
    ],
  },
  s21_lodge_militia_mobilized: {
    flag: 's21_lodge_militia_mobilized',
    title: 'Mobilized the Absalom Pathfinder Relief Brigades',
    category: 'faction',
    summary: 'Committed Ambrus Valsin and Marcos Farabellus’s surviving veterans to hold Absalom’s Ascendant Court bridges against coming planar tremors.',
    rippleEffect: 'Grants +2 Initiative in Session 22 Fight 1 and frontline Lodge reinforcements in Session 24 Fight 1!',
  },
  s21_planar_wards_prioritized: {
    flag: 's21_planar_wards_prioritized',
    title: 'Focused Skyreach’s Arcanists on the Axis Fault-Line',
    category: 'relic',
    summary: 'Directed Master Sorrina Westyr and Kreighton Shaine to stabilize the tearing planar fold into Axis.',
    rippleEffect: 'Grants harmonic stabilization advantages in Sessions 22, 23, and 24!',
  },
  s21_mole_purged_skyreach: {
    flag: 's21_mole_purged_skyreach',
    title: 'Purged the Second Ink Mole Before Skyreach’s Siege',
    category: 'faction',
    summary: 'Unmasked Clerk-Scrivener Veren Maelis before the Decemvirate and seized his counter-sigils before the Split-Astrolabe could spring the inner gates.',
    rippleEffect: 'Bypasses the Siphon-Tunnel and Reliquary Steps waves, removes the Oathbreaker Vault-Champion from the Session 21 Climax, and echoes in the Grand Epilogue.',
  },

  // --- SESSION 22: ECHOES OF THE FALLEN PATHFINDERS (LEGENDARY INTERLUDE) ---
  s22_hedge_labyrinth_solved: {
    flag: 's22_hedge_labyrinth_solved',
    title: 'Charted the Living Hedge Shortcuts of the Open Road',
    category: 'intel',
    summary: 'Mapped the shifting evergreen archways using Pathfinder wayfinder bearings and Chronicle recollections.',
    rippleEffect: 'Bypasses Fight 2 (Gallery of Lost Expeditions) bloodlessly while preserving full spell slots for the Maze Sovereign!',
  },
  s22_chronicle_memories_aligned: {
    flag: 's22_chronicle_memories_aligned',
    title: 'Harmonized the Echoes of Past Pathfinders',
    category: 'alliance',
    summary: 'Honored the fallen explorers of Absalom, Azlant, and the Shackles across the Maze’s memory shrines.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) crossing the Bridge of the Three Schools (Fight 3)!',
  },
  s22_maze_sigil_unlocked: {
    flag: 's22_maze_sigil_unlocked',
    title: 'Aligned the Compass of Four Chronicles',
    category: 'relic',
    summary: 'Solved the four-compass Chronicle dial puzzle inside the Maze Sanctum and claimed the rare Genius Diadem.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) against the Maze Sovereign and her Mirage & Omen Dragons in Fight 4!',
  },
  s22_boon_swords_vanguard: {
    flag: 's22_boon_swords_vanguard',
    title: 'Legendary Boon · Aspect of the Swords (Vanguard of the Open Road)',
    category: 'relic',
    summary: 'Forged the Resonance Key in the School of Swords, claiming the shifting elemental Blade of Four Energies (Greater) and a permanent +1 status bonus to each character’s class Key Attribute.',
    rippleEffect: 'Grants +1 status bonus to class Key Attribute, unique Swords dialogue, +2 Initiative/Blessed payoffs in Axis (S23), and unlocks the Vanguard Charge skip past the 6-foe Starstone Bridge wave in Session 24!',
  },
  s22_boon_scrolls_foresight: {
    flag: 's22_boon_scrolls_foresight',
    title: 'Legendary Boon · Aspect of the Scrolls (Memory of the First Chronicles)',
    category: 'relic',
    summary: 'Forged the Resonance Key in the School of Scrolls, claiming the mirror-silver Reflecting Shield utility buckler and a permanent +1 status bonus to each character’s class Key Attribute.',
    rippleEffect: 'Grants +1 status bonus to class Key Attribute, unique Scrolls dialogue, unlocks the First-Age Charter skip past the 6-foe Axiom Faultline Tribunal in Session 23, and strips construct resistances in Session 24!',
  },
  s22_boon_spells_aegis: {
    flag: 's22_boon_spells_aegis',
    title: 'Legendary Boon · Aspect of the Spells (Harmonic Aegis)',
    category: 'relic',
    summary: 'Forged the Resonance Key in the School of Spells, claiming the Staff of Providence (True) and a permanent +1 status bonus to each character’s class Key Attribute.',
    rippleEffect: 'Grants +1 status bonus to class Key Attribute, unique Spells dialogue, unlocks the Harmonic Fault-Seal skip past the 6-foe Tribunal in Session 23, and unlocks Starstone Ward-Inversion advantages in Session 24!',
  },

  // --- SESSION 23: THE AXIS CONJUNCTION ---
  s23_axiom_charter_invoked: {
    flag: 's23_axiom_charter_invoked',
    title: 'Invoked First-Age Jurisdiction Before the Axis Faultline Tribunal',
    category: 'intel',
    summary: 'Presented valid planar charter credentials or Chronicle Resonance Key authority to neutralize the Eternal City’s faultline blockade.',
    rippleEffect: 'Bypasses Fight 2 (6-foe Axiom Faultline Tribunal) bloodlessly!',
  },
  s23_stabilizer_pylons_tuned: {
    flag: 's23_stabilizer_pylons_tuned',
    title: 'Calibrated the Axiomite Equation Wheel',
    category: 'relic',
    summary: 'Solved the four-ring Axiomite Equation Wheel to recover the Arclord’s Codex and ground the Conjunction Core’s construct plating.',
    rippleEffect: 'Strips construct resistance from the Gargantuan Aolaz Axiom Engine in the Session 23 Climax!',
  },
  s23_planar_anchors_secured: {
    flag: 's23_planar_anchors_secured',
    title: 'Secured the Planar Stabilization Anchors of Axis',
    category: 'combat',
    summary: 'Defeated the Cabal Rift-Architect, the Gargantuan Aolaz Axiom Engine, and their Bythos escort to lock down Golarion’s ley-line equation.',
    rippleEffect: 'Elevates the squad to Level 19 and starts your party Blessed during the Session 24 Ascendant Court Climax!',
    npcUpdates: [
      {
        npcId: 'npc-sorrina',
        newAttitude: 'Helpful',
        note: 'Hails your mastery over the Outer Sphere faultline and weaves your Axis anchors into Absalom’s Starstone perimeter.',
      },
    ],
  },
  s23_axis_truce_forged: {
    flag: 's23_axis_truce_forged',
    title: 'Forged an Axiomite Non-Interference Accord',
    category: 'alliance',
    summary: 'Returned surplus ley-line telemetry to the Eternal City’s arbiters so Axis monitors reinforce Absalom’s planar boundary rather than retaliate.',
    rippleEffect: 'Provides lawful planar ward support during Session 24 and Act VII!',
  },
  s23_axis_anchors_seized: {
    flag: 's23_axis_anchors_seized',
    title: 'Claimed Unfettered Control of the Axis Conjunction Relays',
    category: 'faction',
    summary: 'Retained every Axis stabilization crystal solely for the Decemvirate’s strike into the Starstone Chasm.',
    rippleEffect: 'Overcharges Pathfinder tactical relays entering Session 24 and the Level 20 descent!',
  },

  // --- SESSION 24: THE EVE OF CONVERGENCE ---
  s24_bridge_wards_inverted: {
    flag: 's24_bridge_wards_inverted',
    title: 'Inverted the Ascendant Bridge Starstone Wards',
    category: 'intel',
    summary: 'Used the Swords Vanguard Charge, Spells Harmonic Aegis, or high-rank wardcraft to turn the Starstone Ring’s outer bridge barriers against the invading siege wave.',
    rippleEffect: 'Bypasses Fight 2 (6-foe Defense of the Starstone Bridge) cleanly and lets your squad strike straight for the Cathedral Seals!',
  },
  s24_outer_seals_shattered: {
    flag: 's24_outer_seals_shattered',
    title: 'Unlocked the Ring of Nine Ascensions',
    category: 'relic',
    summary: 'Aligned the Ring of Nine Ascensions puzzle at the Starstone Cathedral perimeter to claim the unique Robes of Xin-Edasseril and disrupt the Heralds’ ritual perimeter.',
    rippleEffect: 'Catches the Convergence Heralds and their Gargantuan Guthallath Off-Guard on Round 1 in the Session 24 Climax!',
  },
  s24_starstone_chasm_opened: {
    flag: 's24_starstone_chasm_opened',
    title: 'Broke the Eve of Convergence & Opened the Starstone Chasm',
    category: 'combat',
    summary: 'Defeated the Herald of Convergence, the Gargantuan Guthallath Siege Engine, and the Devil Herald-Commander across the Starstone Ring.',
    rippleEffect: 'Elevates the squad to Level 20 and unlocks Act VII (Sessions 25–26: Crown of the First Age)!',
  },
  s24_vanguard_assault_chosen: {
    flag: 's24_vanguard_assault_chosen',
    title: 'Decemvirate Mandate · Spearhead Vanguard Descent',
    category: 'faction',
    summary: 'Committed the Grand Lodge’s full combined arms to hammer the Starstone Chasm’s front archway at dawn.',
    rippleEffect: 'Shapes the opening breach posture of Session 25 (Descent into the Starstone Echo)!',
  },
  s24_harmonic_infiltration_chosen: {
    flag: 's24_harmonic_infiltration_chosen',
    title: 'Decemvirate Mandate · Harmonic Ley-Line Insertion',
    category: 'intel',
    summary: 'Used your Axis stabilization anchors to phase silently beneath the Starstone Cathedral’s outer fortifications.',
    rippleEffect: 'Shapes the opening stealth/harmonic insertion of Session 25 (Descent into the Starstone Echo)!',
  },
};
