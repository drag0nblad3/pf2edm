import type { WorldFlagMetadata } from '../../../types/pf2e';

export const ACT_FOUR_WORLD_FLAGS: Record<string, WorldFlagMetadata> = {
  // --- SESSION 13: THE SOTHIS RESONANCE SPIRE ---
  s13_sothis_dispatch_ready: {
    flag: 's13_sothis_dispatch_ready',
    title: 'Sothis Quay Lookouts Posted Early',
    category: 'intel',
    summary: 'Master Kreighton Shaine’s advance charts let Venture-Captain Norden Balentiir station dockside lookouts before arrival.',
    rippleEffect: 'Grants +2 circumstance to Initiative during the Sphinx River Quay stampede!',
  },
  s13_alkenstar_grounding_pins: {
    flag: 's13_alkenstar_grounding_pins',
    title: 'Deployed Alkenstar Grounding Pins in Osirion',
    category: 'relic',
    summary: 'Master Bruga’s dwarven anti-resonance pins arrived intact from Alkenstar to disrupt Consortium drain-cables.',
    rippleEffect: 'Rattles Strike-Captain Veyra’s spire crew Off-Guard on Round 1 in the Sothis Obelisk Climax!',
  },
  s13_colonnade_mandate: {
    flag: 's13_colonnade_mandate',
    title: 'Sothis Royal Stewardship Mandate',
    category: 'alliance',
    summary: 'Earned High Sun-Scholar Nefreti’s full trust at the Sandswept Hall council and received Sothis’s lapis stewardship writ.',
    rippleEffect: 'Lets the squad walk peacefully past the Axis Aeon auditors in the Colonnade of Law without fighting!',
  },
  s13_flank_canal_opened: {
    flag: 's13_flank_canal_opened',
    title: 'River-Captain Khafra’s Irrigation Flank Gate',
    category: 'alliance',
    summary: 'Won River-Captain Khafra’s backing after saving the Sphinx River docks from a Consortium-triggered stampede.',
    rippleEffect: 'Grants +2 circumstance to Initiative against the six-foe Aspis Courtyard Strike Team!',
  },
  s13_norden_ward_blessing: {
    flag: 's13_norden_ward_blessing',
    title: 'Solar Ward Blessing of the Sandswept Hall',
    category: 'alliance',
    summary: 'Earned Venture-Captain Norden Balentiir’s solar censer blessing ahead of the Sothis Spire assault.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in the Sothis Resonance Spire Climax!',
  },
  s13_solar_plinth_aligned: {
    flag: 's13_solar_plinth_aligned',
    title: 'Aligned the Four-Horizon Solar Plinth',
    category: 'relic',
    summary: 'Rotated Sothis’s ancient Dawn–Zenith–Dusk–Nadir azimuth rings to unseal the shaded eastern stair.',
    rippleEffect: 'Grants +2 circumstance to Initiative in the Sothis Spire Climax and 350 gp in ceremonial medallions!',
  },
  s13_spire_climax_won: {
    flag: 's13_spire_climax_won',
    title: 'Stabilized the Sothis Resonance Spire',
    category: 'combat',
    summary: 'Defeated Aspis Strike-Captain Veyra and the awakened sandstone Stone Bulwark to save Sothis’s First Age obelisk.',
    rippleEffect: 'Secures Osirion’s capital, advances the squad to Level 12, and answers Archivist Tessa Vane’s call in Wati.',
    npcUpdates: [
      {
        npcId: 'npc-norden-balentiir',
        newAttitude: 'Helpful',
        note: 'Deeply impressed by the squad’s disciplined defense of Sothis and the Sphinx River quay.',
      },
    ],
  },
  s13_spire_archive_linked: {
    flag: 's13_spire_archive_linked',
    title: 'Linked Sothis Spire as a Grand Archive Warning Beacon',
    category: 'faction',
    summary: 'Entrusted the calmed Sothis obelisk to High Sun-Scholar Nefreti and the Grand Archive to monitor cabal harmonics.',
    rippleEffect: 'Maps acoustic dead-zones in Wati’s Tomb of the Singing Scarab in Session 14.',
  },
  s13_spire_sealed_dormant: {
    flag: 's13_spire_sealed_dormant',
    title: 'Grounded the Sothis Spire Completely Dormant',
    category: 'faction',
    summary: 'Locked Sothis’s First Age obelisk silent so the Split-Astrolabe cannot draw power from Osirion’s capital.',
    rippleEffect: 'Starves the Pillars of the Sun reserve gate capacitor—leaving the Sun-Temple Gate guardians Off-Guard on Round 1 in Session 16!',
  },

  // --- SESSION 14: TOMB OF THE SINGING SCARAB ---
  s14_buried_court_appeased: {
    flag: 's14_buried_court_appeased',
    title: 'Honored the First Dynasty Buried Court',
    category: 'intel',
    summary: 'Observed authentic Old Osiriani funerary greetings to earn peaceful passage from the royal Unrisen viziers.',
    rippleEffect: 'Bypasses the Buried Court fight bloodlessly and grants +2 Initiative in Akhet-Ra’s Sanctum!',
  },
  s14_scarab_hymn_sung: {
    flag: 's14_scarab_hymn_sung',
    title: 'Sounded the Pre-Earthfall Hymn of the Singing Scarab',
    category: 'relic',
    summary: 'Played the exact five-note pharaonic hymn (Ankh → Sun → Scarab → River → Sun) to unlock the inner crypt in harmony.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in the Singing Scarab Sanctum Climax!',
  },
  s14_akhet_ra_freed: {
    flag: 's14_akhet_ra_freed',
    title: 'Shattered the Cabal’s Soul-Binding Censer',
    category: 'combat',
    summary: 'Broke the Split-Astrolabe’s binding censer mid-combat atop the gilded scarab mosaic.',
    rippleEffect: 'Freed Sage-Pharaoh Akhet-Ra’s mind and staggered the sanctum’s compulsion Off-Guard.',
  },
  s14_singing_scarab_relic: {
    flag: 's14_singing_scarab_relic',
    title: 'Claimed Sage-Pharaoh Akhet-Ra’s Singing Scarab Relic',
    category: 'relic',
    summary: 'Received the First Age Counter-Harmonic Scarab Tuning Relic after learning the listening spires were built to warn Golarion of Earthfall.',
    rippleEffect: 'Disrupts Lieutenant Khatem’s mirror wards in Session 15 and unlocks a stealth cloak past aberrations in Session 16!',
    npcUpdates: [
      {
        npcId: 'npc-tessa-vane',
        newAttitude: 'Helpful',
        note: 'Overjoyed to record Sage-Pharaoh Akhet-Ra’s firsthand pre-Earthfall account alongside your squad in Wati.',
      },
    ],
  },

  // --- SESSION 15: THE PHARAOH'S MIRROR ---
  s15_dune_race_won: {
    flag: 's15_dune_race_won',
    title: 'Won the Parched Dunes Sand-Skiff Race',
    category: 'intel',
    summary: 'Outraced Lieutenant Khatem’s blasting-sled convoy across the shifting dunes to seize the high sandstone pass first.',
    rippleEffect: 'Grants +2 circumstance to Initiative against the awakened Adult Cinder Dragon!',
  },
  s15_cinder_dragon_defeated: {
    flag: 's15_cinder_dragon_defeated',
    title: 'Vanquished the Parched Dunes Cinder Dragon',
    category: 'combat',
    summary: 'Slew a Huge Adult Cinder Dragon solo atop the sun-scorched sandstone ridge.',
    rippleEffect: 'Cleared the path to the emerald oasis terraces and cemented the squad’s desert legend.',
  },
  s15_vanguard_bypassed: {
    flag: 's15_vanguard_bypassed',
    title: 'Slipped the Sand-Conduit Sluice Past the Girtablilu Vanguard',
    category: 'intel',
    summary: 'Bypassed the buried observatory’s focusing gallery cleanly without alerting the Girtablilu Seer.',
    rippleEffect: 'Preserved full squad spells and hit points for the Pharaoh’s Mirror Climax!',
  },
  s15_azimuth_key_solved: {
    flag: 's15_azimuth_key_solved',
    title: 'Aligned the Pharaoh’s Star-Chart Azimuth Dial',
    category: 'relic',
    summary: 'Locked the four celestial relay quadrants (Starstone → Sothis → Mirror → Azlant) to open the high overlook.',
    rippleEffect: 'Grants +2 circumstance to Initiative in the Pharaoh’s Mirror Climax and 450 gp in gold prisms!',
  },
  s15_mirror_counter_flash: {
    flag: 's15_mirror_counter_flash',
    title: 'Timed the Pharaoh’s Mirror Counter-Flash',
    category: 'intel',
    summary: 'Re-angled the forty-foot bronze dish to fire a blinding counter-harmonic flash toward the Pillars of the Sun at dawn.',
    rippleEffect: 'Leaves Chief Harmonic Architect Setep-Khar’s summit guard Off-Guard on Round 1 in Session 16!',
  },
  s15_mirror_dismantled: {
    flag: 's15_mirror_dismantled',
    title: 'Dismantled the Pharaoh’s Mirror & Seized Patrol Rosters',
    category: 'faction',
    summary: 'Rendered the Southern Mirror permanently inert and extracted Setep-Khar’s mountain patrol schedules from Lieutenant Khatem.',
    rippleEffect: 'Grants +2 circumstance to Initiative during the Pillars of the Sun Causeway battle in Session 16!',
  },

  // --- SESSION 16: SHATTERED SKIES OF THE PILLARS OF THE SUN ---
  s16_scarab_phase_cloak: {
    flag: 's16_scarab_phase_cloak',
    title: 'Cloaked Past the Prism Gallery with Akhet-Ra’s Scarab',
    category: 'relic',
    summary: 'Used the Singing Scarab Tuning Relic to phase silently past deep-ocean Azlanti aberrations in the Mirror Gallery.',
    rippleEffect: 'Bypasses the Prism Gallery fight cleanly ahead of the Act IV Finale!',
  },
  s16_solar_prism_solved: {
    flag: 's16_solar_prism_solved',
    title: 'Aligned the Four-Peak Solar Prism Console',
    category: 'relic',
    summary: 'Balanced the summit’s Amber → Lapis → Gold → Azure crystal lenses to bathe the squad in radiant focus.',
    rippleEffect: 'Starts your squad Blessed (+1 status to attacks) in the Act IV Finale and yields 500 gp in sun-cut jewels!',
  },
  s16_pillars_climax_won: {
    flag: 's16_pillars_climax_won',
    title: 'Shattered the Pillars of the Sun Signal Crown',
    category: 'combat',
    summary: 'Defeated Chief Harmonic Architect Setep-Khar and a Sun-Crest Adult Resurrection Dragon to end Act IV in Osirion.',
    rippleEffect: 'Advances the squad to Level 14, earns Grand Lodge commendation, and launches Act V across the Arcadian Ocean!',
  },
  s16_azlant_charts_secured: {
    flag: 's16_azlant_charts_secured',
    title: 'Secured Arcadian Ocean Charts for Calisro Benarry',
    category: 'faction',
    summary: 'Delivered Setep-Khar’s drowned-spire charts straight to Venture-Captain Calisro Benarry and Archivist Tessa Vane.',
    rippleEffect: 'Arms the Pathfinder expedition vessel for Act V · Session 17 (Voyage to the Drowned Spires).',
  },
  s16_osirian_ward_pact: {
    flag: 's16_osirian_ward_pact',
    title: 'Forged the Osirian–Grand Lodge Ward Pact',
    category: 'alliance',
    summary: 'United Sothis’s Sun-Scholars with the Pathfinder Society to keep Osirion’s First Age spires guarded forever.',
    rippleEffect: 'Wins Osirian ward-caster allies for the later acts of Chronicles of the Starstone Echoes.',
  },
};
