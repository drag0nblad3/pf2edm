import type { CompanionSpriteCell } from './companionSpriteMetadata';

const s = (
  id: string,
  sheetId: 'summons_elementals_undead' | 'summons_planars_apparitions',
  col: 0 | 1 | 2 | 3,
  row: 0 | 1 | 2 | 3,
  label: string,
  size: CompanionSpriteCell['size'],
  category: CompanionSpriteCell['category'],
  keywords: readonly string[]
): CompanionSpriteCell => ({ id, sheetId, col, row, label, size, category, keywords });

/**
 * 32 summoned creature, necromancer thrall, planar/fey, animist apparition & spell manifestation tokens
 * across two 4x4 sheets, seamlessly merged into COMPANION_SPRITE_LIST (sheets 7 and 8).
 */
export const SUMMON_AND_APPARITION_SPRITES = [
  // Sheet 7: Elementals & Undead / Necromancer Thralls (16)
  s('sum_fire_elemental', 'summons_elementals_undead', 0, 0, 'Living Fire Elemental', 'Medium', 'tactical_gadget_summon', ['fire elemental', 'flame', 'summon elemental']),
  s('sum_water_elemental', 'summons_elementals_undead', 1, 0, 'Crashing Water Elemental', 'Medium', 'tactical_gadget_summon', ['water elemental', 'wave', 'brine', 'tidal']),
  s('sum_earth_elemental', 'summons_elementals_undead', 2, 0, 'Granite Earth Elemental', 'Medium', 'tactical_gadget_summon', ['earth elemental', 'stone', 'rock', 'boulder']),
  s('sum_air_elemental', 'summons_elementals_undead', 3, 0, 'Cyclone Air Elemental', 'Medium', 'tactical_gadget_summon', ['air elemental', 'wind', 'zephyr', 'tempest']),
  s('sum_metal_elemental', 'summons_elementals_undead', 0, 1, 'Mercury Metal Elemental', 'Medium', 'tactical_gadget_summon', ['metal elemental', 'iron', 'quicksilver', 'steel']),
  s('sum_wood_elemental', 'summons_elementals_undead', 1, 1, 'Briar Wood Elemental', 'Medium', 'tactical_gadget_summon', ['wood elemental', 'plant', 'arboreal', 'briar']),
  s('sum_magma_elemental', 'summons_elementals_undead', 2, 1, 'Molten Magma Elemental', 'Large', 'tactical_gadget_summon', ['magma', 'lava', 'pyroclasm', 'greater fire']),
  s('sum_ice_elemental', 'summons_elementals_undead', 3, 1, 'Glacier Ice Elemental', 'Medium', 'tactical_gadget_summon', ['ice elemental', 'frost', 'glacier', 'cold']),
  s('sum_skeleton_thrall', 'summons_elementals_undead', 0, 2, 'Skeletal Spearman Thrall', 'Medium', 'undead_minion', ['skeleton', 'skeletal', 'spear', 'thrall']),
  s('sum_zombie_thrall', 'summons_elementals_undead', 1, 2, 'Grave-Wrapped Zombie Thrall', 'Medium', 'undead_minion', ['zombie', 'mummy', 'shambler', 'corpse']),
  s('sum_spectral_wraith', 'summons_elementals_undead', 2, 2, 'Spectral Wraith Shade', 'Medium', 'undead_minion', ['wraith', 'shadow', 'ghost', 'specter', 'incorporeal']),
  s('sum_grasping_bones', 'summons_elementals_undead', 3, 2, 'Grasping Bone-Hand Thrall', 'Medium', 'undead_minion', ['bone wall', 'skeletal hands', 'grave thrall', 'necromancer']),
  s('sum_graveknight', 'summons_elementals_undead', 0, 3, 'Armored Graveknight Champion', 'Medium', 'undead_minion', ['graveknight', 'death knight', 'greater undead']),
  s('sum_flaming_skull', 'summons_elementals_undead', 1, 3, 'Green-Flame Arcane Skull', 'Small', 'undead_minion', ['flaming skull', 'beheaded', 'demilich', 'skull']),
  s('sum_ghoul_stalker', 'summons_elementals_undead', 2, 3, 'Feral Ghoul Stalker', 'Medium', 'undead_minion', ['ghoul', 'ghast', 'undead stalker']),
  s('sum_flesh_colossus', 'summons_elementals_undead', 3, 3, 'Necromantic Flesh Golem', 'Large', 'undead_minion', ['flesh golem', 'bone colossus', 'abomination', 'construct undead']),

  // Sheet 8: Celestials, Fiends, Fey, Animist Apparitions & Spell Manifestations (16)
  s('sum_radiant_archon', 'summons_planars_apparitions', 0, 0, 'Radiant Lantern Archon', 'Small', 'tactical_gadget_summon', ['lantern archon', 'archon', 'celestial orb']),
  s('sum_angel_messenger', 'summons_planars_apparitions', 1, 0, 'Angelic Valkyrie Messenger', 'Medium', 'tactical_gadget_summon', ['angel', 'celestial', 'cassi', 'valkyrie', 'messenger']),
  s('sum_azata_bralani', 'summons_planars_apparitions', 2, 0, 'Azata Storm Warrior', 'Medium', 'tactical_gadget_summon', ['azata', 'bralani', 'lyrakien', 'celestial storm']),
  s('sum_arbiter_aeon', 'summons_planars_apparitions', 3, 0, 'Crystalline Arbiter Aeon', 'Small', 'tactical_gadget_summon', ['aeon', 'arbiter', 'monitor', 'inevitable']),
  s('sum_crimson_imp', 'summons_planars_apparitions', 0, 1, 'Crimson Imp Fiend', 'Tiny', 'tactical_gadget_summon', ['imp', 'quasit', 'devil', 'demon', 'fiend']),
  s('sum_hellhound', 'summons_planars_apparitions', 1, 1, 'Infernal Hellhound', 'Medium', 'tactical_gadget_summon', ['hellhound', 'fiend hound', 'infernal beast']),
  s('sum_dryad_archer', 'summons_planars_apparitions', 2, 1, 'Woodland Dryad Archer', 'Medium', 'tactical_gadget_summon', ['dryad', 'fey', 'nymph', 'sylvan']),
  s('sum_redcap_trickster', 'summons_planars_apparitions', 3, 1, 'Iron-Booted Redcap Fey', 'Small', 'tactical_gadget_summon', ['redcap', 'gremlin', 'pugwampi', 'fey trickster']),
  s('app_witness_battles', 'summons_planars_apparitions', 0, 2, 'Witness to Ancient Battles', 'Medium', 'class_manifestation', ['witness to ancient battles', 'hoplite', 'animist', 'apparition']),
  s('app_steward_stone_fire', 'summons_planars_apparitions', 1, 2, 'Steward of Stone and Fire', 'Medium', 'class_manifestation', ['steward of stone and fire', 'volcanic spirit', 'animist']),
  s('app_vanguard_waters', 'summons_planars_apparitions', 2, 2, 'Vanguard of Roaring Waters', 'Medium', 'class_manifestation', ['vanguard of roaring waters', 'water stag', 'animist']),
  s('app_impostor_hidden', 'summons_planars_apparitions', 3, 2, 'Impostor in Hidden Places', 'Medium', 'class_manifestation', ['impostor in hidden places', 'shadow phantom', 'animist']),
  s('app_echo_lost_moments', 'summons_planars_apparitions', 0, 3, 'Echo of Lost Moments', 'Medium', 'class_manifestation', ['echo of lost moments', 'hourglass spirit', 'time', 'animist']),
  s('app_stalker_boughs', 'summons_planars_apparitions', 1, 3, 'Stalker in Darkened Boughs', 'Medium', 'class_manifestation', ['stalker in darkened boughs', 'forest predator', 'animist']),
  s('spell_spiritual_weapon', 'summons_planars_apparitions', 2, 3, 'Spiritual Armament Blade', 'Object', 'class_manifestation', ['spiritual weapon', 'spiritual armament', 'floating sword', 'force blade']),
  s('spell_arcane_orb', 'summons_planars_apparitions', 3, 3, 'Arcane Sigil Orb / Unseen Servant', 'Small', 'class_manifestation', ['flaming sphere', 'arcane eye', 'unseen servant', 'force orb', 'spell manifestation']),
] as const satisfies readonly CompanionSpriteCell[];
